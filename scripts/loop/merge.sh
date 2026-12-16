#!/usr/bin/env bash
# 루프 머지 스크립트 (루프 운영 노트 3절). 사용: scripts/loop/merge.sh <PR 번호>
# CI 대기 → 잠금 → main 최신 · 필수 검사 재확인 → 다른 세션 리뷰 확인 → 확인한 sha로 squash 머지.
# GitHub Free 비공개 레포라 서버가 머지를 막지 않는다. 이 스크립트를 거치지 않은 머지는 규칙 위반이다.
# 리뷰 확인(review-gate.ts): 첫 줄이 '리뷰 판정:'인 마지막 PR 댓글이 아래 꼴이어야 한다.
#   리뷰 판정: 통과
#   검토 커밋: <sha 앞 7자리 이상>
# 검토 커밋이 head이거나, 그 뒤 커밋이 모두 GitHub 브랜치 업데이트(update-branch)로 생긴 main 따라잡기 merge
# (committer가 web-flow · 부모 둘 중 하나가 main)여야 통과다. 로컬에서 만든 merge는 충돌이 없어도 다시 리뷰받는다.
# 한계: GitHub 웹 화면의 충돌 편집기로 만든 merge도 committer가 web-flow라 면제된다.
# 종료 코드: 0 머지됨 · 1 CI 실패(고쳐서 다시 부른다) · 2 막힘(loop:blocked) · 3 리뷰 미통과(리뷰를 요청한다)
set -euo pipefail

PR="${1:?사용: scripts/loop/merge.sh <PR 번호>}"
REPO="${POLARIS_REPO:-Yarr-mio/atlas}"
LOCK_DIR="${POLARIS_LOOP_DIR:-$HOME/.config/polaris-loop}/merge.lock"
REQUIRED_CHECKS=(check pr-meta gitleaks e2e)
# REQUIRED_CHECKS 중 ci.yml 작업. 이것이 끝났는데 다른 ci.yml 검사가 없으면 그 검사 전 커밋이다
CI_WORKFLOW_CHECK=check
POLL_SECONDS=20
CI_TIMEOUT_SECONDS=3600
LOCK_RETRY_SECONDS=30
LOCK_TIMEOUT_SECONDS=1200
REVIEW_GATE="$(dirname "${BASH_SOURCE[0]}")/review-gate.ts"
EXIT_REVIEW_NOT_PASSED=3

log() { printf '[merge.sh #%s] %s\n' "$PR" "$*" >&2; }

blocked() {
  log "$1"
  # gh pr edit은 Projects (classic) 필드를 같이 읽어 GraphQL 오류로 실패한다. REST로 붙인다.
  gh api -X POST "repos/$REPO/issues/$PR/labels" -f "labels[]=loop:blocked" >/dev/null || true
  exit 2
}

head_sha() { gh pr view "$PR" -R "$REPO" --json headRefOid --jq .headRefOid; }

# 검사 하나의 최신 실행 결과: success · failure 등 결론, 아니면 queued · in_progress, 없으면 missing
check_result() {
  gh api "repos/$REPO/commits/$1/check-runs?check_name=$2" \
    --jq '[.check_runs[]] | sort_by(.started_at) | last | (.conclusion // .status) // "missing"'
}

# 필수 검사 셋의 상태: green(모두 success) · red(하나라도 실패) · pending ·
# stale(같은 ci 워크플로의 check가 끝나 success인데 없는 검사가 있다 = 그 검사를 더하기 전 main에서 갈라진 커밋).
# 막 push해 검사가 아직 생기지 않은 head는 check도 없으므로 pending으로 기다린다
checks_state() {
  local sha="$1" name result state=green missing=0 ci_done=0
  for name in "${REQUIRED_CHECKS[@]}"; do
    result=$(check_result "$sha" "$name")
    case "$result" in
      success) [[ "$name" == "$CI_WORKFLOW_CHECK" ]] && ci_done=1 ;;
      missing) missing=1 ;;
      queued | in_progress | pending | waiting | requested) state=pending ;;
      *)
        log "필수 검사 '$name' = $result (sha ${sha:0:7})"
        echo red
        return
        ;;
    esac
  done
  if ((missing)); then
    [[ "$state" == green ]] && ((ci_done)) && state=stale || state=pending
  fi
  echo "$state"
}

update_branch() {
  gh api -X PUT "repos/$REPO/pulls/$PR/update-branch" -f expected_head_sha="$1" >/dev/null ||
    blocked "브랜치 업데이트 실패(충돌일 수 있다). git merge origin/main으로 풀고 push한 뒤 다시 부른다."
}

# 1. CI가 끝날 때까지 기다린다(잠금 없이).
wait_for_ci() {
  local waited=0 sha state
  log "CI 대기 중..."
  while true; do
    sha=$(head_sha)
    state=$(checks_state "$sha")
    case "$state" in
      green) return 0 ;;
      red)
        log "CI 실패. 고쳐서 push한 뒤 다시 부른다. (gh pr checks $PR)"
        exit 1
        ;;
      stale)
        if ! is_up_to_date "$sha"; then
          log "새 필수 검사가 없는 커밋(그 검사 전 main에서 갈라짐) → 브랜치 업데이트 후 CI를 다시 기다린다."
          update_branch "$sha"
        fi
        ;;
    esac
    ((waited >= CI_TIMEOUT_SECONDS)) && blocked "CI가 ${CI_TIMEOUT_SECONDS}초 안에 끝나지 않았다."
    sleep "$POLL_SECONDS"
    waited=$((waited + POLL_SECONDS))
  done
}

release_lock() { rmdir "$LOCK_DIR" 2>/dev/null || true; }

# 2. 잠금(mkdir은 원자적). 15분 넘은 잠금은 지휘 세션이 지운다.
acquire_lock() {
  local waited=0
  mkdir -p "$(dirname "$LOCK_DIR")"
  until mkdir "$LOCK_DIR" 2>/dev/null; do
    ((waited >= LOCK_TIMEOUT_SECONDS)) && blocked "잠금을 ${LOCK_TIMEOUT_SECONDS}초 동안 못 잡았다: $LOCK_DIR"
    sleep "$LOCK_RETRY_SECONDS"
    waited=$((waited + LOCK_RETRY_SECONDS))
  done
  trap release_lock EXIT
}

# 3. PR 머리에 main이 들어 있는가(뒤처진 커밋 수 0)
is_up_to_date() {
  [[ "$(gh api "repos/$REPO/compare/main...$1" --jq .behind_by)" == "0" ]]
}

# 4. 다른 세션 리뷰 통과 확인(머지할 sha 기준). 리뷰를 요청하면 되는 상태라 라벨은 붙이지 않는다.
require_review() {
  local reason
  if ! reason=$(node "$REVIEW_GATE" "$REPO" "$PR" "$1"); then
    log "리뷰 미통과 (sha ${1:0:7}): ${reason:-리뷰 확인 실패}. 리뷰 세션에 리뷰를 요청한 뒤 다시 부른다."
    exit "$EXIT_REVIEW_NOT_PASSED"
  fi
}

main() {
  local sha
  require_review "$(head_sha)" # 리뷰 없는 PR이 CI를 다 기다리지 않게 먼저 한 번 본다
  while true; do
    wait_for_ci
    acquire_lock
    sha=$(head_sha)
    if ! is_up_to_date "$sha"; then
      log "main보다 뒤처짐 → 브랜치 업데이트 후 CI를 다시 기다린다."
      release_lock
      trap - EXIT
      update_branch "$sha"
      sleep "$POLL_SECONDS"
      continue
    fi
    if [[ "$(checks_state "$sha")" != green ]]; then
      log "확인한 sha ${sha:0:7}의 필수 검사가 모두 통과하지 않아 처음부터 다시 본다."
      release_lock
      trap - EXIT
      continue
    fi
    require_review "$sha"
    # 5. 확인한 sha 그대로 squash 머지. -R을 주면 gh가 로컬 브랜치를 건드리지 않는다(worktree 안전).
    #    원격 브랜치는 레포 설정 delete_branch_on_merge가 지운다(gh의 브랜치 삭제 옵션을 함께 쓰면 404로 실패한다).
    gh pr merge "$PR" -R "$REPO" --squash --match-head-commit "$sha"
    log "머지 완료 (sha ${sha:0:7})"
    return 0
  done
}

main
