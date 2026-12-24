import { FullFrame, NextButton, type PageProps } from './PageFrame';
import { PICTURES } from './pictures';

/** The end of the way: Paris is there. */
export function Ready({ onNext }: PageProps) {
  return (
    <FullFrame
      title="Bienvenue à Lutèce !"
      text="Le premier monument est peut-être au coin de la rue !"
      picture={PICTURES.ready}
      footer={<NextButton label="C’est parti !" onPress={onNext} />}
    />
  );
}
