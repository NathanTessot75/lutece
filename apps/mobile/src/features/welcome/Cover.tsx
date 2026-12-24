import { FullFrame, NextButton, type PageProps } from './PageFrame';
import { PICTURES } from './pictures';

/** What Lutèce is. */
export function Cover({ onNext }: PageProps) {
  return (
    <FullFrame
      title="Lutèce"
      name
      text="Explorez Paris, capturez ses monuments et relevez des défis."
      picture={PICTURES.cover}
      footer={<NextButton label="Commencer" onPress={onNext} />}
    />
  );
}
