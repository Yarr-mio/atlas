import type { FlowStepView } from '@polaris/doc-model';
import {
  DesignSection,
  DesignShapeFields,
  DesignTextFields,
} from '@/editors/canvas';
import { useDesignWriter } from '@/editors/flow/panel/hooks/use-design-writer';

/** 단계 디자인 속성 접힌 절(FL-8): 텍스트 · 모양 */
export function StepDesignSection({ step }: { step: FlowStepView }) {
  const write = useDesignWriter(step.id);
  return (
    <DesignSection hint="텍스트 · 모양">
      <DesignTextFields design={step.design} write={write} />
      <DesignShapeFields design={step.design} write={write} />
    </DesignSection>
  );
}
