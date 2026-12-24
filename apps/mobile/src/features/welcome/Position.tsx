import { useState } from 'react';

import { askForPosition } from '@/lib/location';

import { NextButton, Note, PageFrame, type PageProps } from './PageFrame';
import { PICTURES } from './pictures';
import { Sheet } from './Sheet';

/**
 * Why the app wants the position, then the question of iOS. There is no way
 * around it but its own answers: Apple refuses a page that lets the player put
 * the question off, or a button that sounds like its answer.
 */
export function Position({ shown, onNext }: PageProps) {
  const [asking, setAsking] = useState(false);
  const ask = () => {
    setAsking(true);
    // Refused, the map says how to change one's mind.
    void askForPosition().finally(() => {
      setAsking(false);
      onNext();
    });
  };
  return (
    <PageFrame
      title={'Activez\nla géolocalisation'}
      text="Elle montre les monuments proches et vérifie que vous êtes bien devant."
      footer={
        <>
          <Note>Lutèce ne lit votre position que lorsque l’app est ouverte.</Note>
          <NextButton label="Continuer" busy={asking} onPress={ask} />
        </>
      }
    >
      <Sheet picture={PICTURES.position} shown={shown} />
    </PageFrame>
  );
}
