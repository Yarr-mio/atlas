# GitHub App 연결

레포를 GitHub App으로 이으면 PR 상태(열림 · 초안 · 머지됨 · 닫힘)와 제목이 개발 문서 · 이슈에 저절로 보이고, 이슈 상태가 브랜치 · PR에 맞춰 앞으로 움직인다. App이 없어도 레포 수동 등록은 그대로 쓸 수 있다.

로그인용 GitHub OAuth App(`GITHUB_CLIENT_ID`)과는 **다른 것**이다. 값을 섞지 않는다.

## 1. App 등록 (사람이 한다)

`<주소>`는 서버의 `APP_ORIGIN`(예: `https://atlas.example.com`)이다. 웹훅은 GitHub가 부르는 주소라 인터넷에서 열려 있어야 한다.

1. GitHub의 Settings → Developer settings → GitHub Apps → **New GitHub App**을 연다. 조직 레포를 쓰면 조직의 Settings에서 만든다.
2. 주소를 넣는다.

   | 칸                                                     | 값                                             |
   | ------------------------------------------------------ | ---------------------------------------------- |
   | Homepage URL                                           | `<주소>`                                       |
   | Callback URL                                           | `<주소>/api/github/callback`                   |
   | Request user authorization (OAuth) during installation | **끈다**(켜면 Setup URL이 막힌다)              |
   | Setup URL                                              | `<주소>/api/github/setup`                      |
   | Redirect on update                                     | 끈다                                           |
   | Webhook → Active                                       | 켠다                                           |
   | Webhook URL                                            | `<주소>/api/github/webhook`                    |
   | Webhook secret                                         | 새로 만든 긴 무작위 값(`openssl rand -hex 32`) |

3. Repository permissions를 고른다. 모두 **Read-only**다. 나머지는 No access로 둔다.

   | 권한          | 이유                                                                                         |
   | ------------- | -------------------------------------------------------------------------------------------- |
   | Metadata      | 필수 기본 권한. 레포 이름 · 설치된 레포 확인                                                 |
   | Pull requests | `pull_request` 이벤트를 받고, 이을 때 이미 있던 PR의 상태를 한 번 읽는다                     |
   | Contents      | 브랜치 생성(`create`) 이벤트는 GitHub가 이 권한이 있어야만 보낸다. 서버는 코드를 읽지 않는다 |

   Contents를 주고 싶지 않으면 빼도 된다. 그러면 "브랜치 생성 → in_progress"만 되지 않고 나머지는 같다.

4. Subscribe to events에서 **Create**와 **Pull request**를 켠다. 설치 해제 · 레포 제외 이벤트는 고르지 않아도 온다.
5. Where can this GitHub App be installed?는 우리 조직만 쓰면 Only on this account를 고른다.
6. 만든 뒤 화면에서 **Generate a new client secret**과 **Generate a private key**를 누른다. 비공개 키는 `.pem` 파일로 내려온다.

## 2. 환경 변수

`apps/api/.env`에 여섯 개를 **모두** 넣는다. 모두 비우면 기능이 꺼지고, 일부만 넣으면 서버가 시작하지 않는다.

| 이름                        | 값                                                   |
| --------------------------- | ---------------------------------------------------- |
| `GITHUB_APP_ID`             | App 화면의 App ID                                    |
| `GITHUB_APP_SLUG`           | App 주소 `github.com/apps/<slug>`의 slug             |
| `GITHUB_APP_PRIVATE_KEY`    | `.pem` 파일을 base64 한 줄로: `base64 -i <파일>.pem` |
| `GITHUB_APP_WEBHOOK_SECRET` | 위에서 만든 Webhook secret                           |
| `GITHUB_APP_CLIENT_ID`      | App 화면의 Client ID                                 |
| `GITHUB_APP_CLIENT_SECRET`  | 만든 client secret                                   |

비밀 값은 커밋 · 로그 · PR에 남기지 않는다. 내려받은 `.pem`은 서버에 넣은 뒤 지운다.

## 3. 연결 확인

1. 프로젝트 설정 → 레포에서 레포를 등록하고 **App 설치**를 누른다. GitHub에서 인가하고, 처음이면 설치할 레포를 고른다.
2. 돌아온 화면에 "App 설치됨"이 보이면 끝이다. 설치 뒤 App에 레포를 더했으면 그 레포에서도 **App 설치**를 한 번 누른다(저절로 이어지지 않는다).
3. "GitHub 연결 요청을 확인하지 못해"라고 나오면 15분이 지났거나 GitHub가 `state`를 돌려주지 않은 것이다. 아무것도 이어지지 않았으니 **App 설치**를 다시 누른다.
4. 웹훅이 오지 않으면 App 설정 → Advanced → Recent Deliveries에서 응답을 본다. 401은 Webhook secret이 다르다는 뜻이다. GitHub는 실패한 배달을 다시 보내지 않으므로 여기서 Redeliver를 누른다(3일 안).

## 4. 안전하게 잇는 방식

- 주소에 붙어 오는 `installation_id`는 읽지 않는다. 설치 번호는 서버가 App 키로 GitHub에 묻는다.
- 연결을 누른 사람이 GitHub에서 인가하면, 그 사람 권한으로 이 레포가 보이는지 확인한 뒤에만 잇는다. 사용자 토큰은 이 확인에만 쓰고 저장하지 않으며 바로 폐기한다.
- 왕복은 세션에 묶인 일회용 `state`(15분, 해시로 저장)로 확인한다.
- 웹훅은 원문 바이트의 HMAC-SHA256 서명을 시간 차 없는 비교로 확인한다. 틀리면 401이고 아무것도 하지 않는다. 같은 배달 ID는 7일 동안 한 번만 반영한다.
- 웹훅은 이 App으로 이은 레포에만 반영한다. 이름이 아니라 GitHub의 레포 번호와 설치 번호로 찾는다.

## 5. 이슈 자동 전환

| GitHub에서                | 이슈          |
| ------------------------- | ------------- |
| 브랜치 생성               | `in_progress` |
| PR 열림(초안 제외)        | `in_review`   |
| 이어진 PR이 **모두** 머지 | `done`        |
| PR이 머지 없이 닫힘       | 그대로        |

- 이슈는 이슈에 단 PR 링크, 이은 브랜치 폴더, 브랜치 이름의 이슈 키(`feat/ATLAS-21-chat`)로 찾는다. 포크에서 연 PR은 브랜치 이름으로 찾지 않는다(바깥 사람이 이름만으로 상태를 바꾸지 못하게).
- 이을 때 그 레포에 열려 있는 PR 목록을 한 번 읽는다. 목록을 읽기 전에는 모르는 PR이 있을 수 있어 그 프로젝트의 이슈를 `done`으로 옮기지 않고, 다음 PR이 머지될 때 다시 읽는다. 잇기 전에 머지 없이 닫힌 PR은 세지 않는다.
- GitHub 장애와 서버 재시작이 겹치면 머지된 PR의 이슈가 `in_review`에 남을 수 있다. 그때는 사람이 `done`으로 옮긴다.
- 앞으로만 움직이고 `done` · `canceled`는 건드리지 않는다. 점유 · 담당은 바꾸지 않는다.
- 프로젝트 설정의 **자동 상태 전환**에서 끌 수 있다. 꺼도 PR 상태는 계속 보인다.
