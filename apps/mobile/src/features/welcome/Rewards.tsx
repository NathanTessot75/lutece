import { NextButton, PageFrame, type PageProps } from './PageFrame';
import { PICTURES } from './pictures';
import { Sheet } from './Sheet';

/** What the captures bring: a collection to fill, points, badges and a rank. */
export function Rewards({ shown, onNext }: PageProps) {
  return (
    <PageFrame
      title={'Collectionnez\net progressez'}
      text="Gagnez des points, débloquez des badges et grimpez dans le classement."
      footer={<NextButton label="Suivant" onPress={onNext} />}
    >
      <Sheet picture={PICTURES.rewards} shown={shown} />
    </PageFrame>
  );
}
