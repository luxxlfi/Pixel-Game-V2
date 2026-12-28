import { lazy, Suspense, useRef } from 'react';
import { CatalogScreen } from './components/CatalogScreen';
import { CharacterCreator } from './components/CharacterCreator';
import { TitleScreen } from './components/TitleScreen';
import { playSound } from './audio/sound';
import { useCharacterCreator } from './hooks/useCharacterCreator';
import { useProgress } from './hooks/useProgress';
import type { WorldSpot } from './game/WorldScene';

/** Every plot starts with the house and the pond. Upgrades will raise its level. */
const START_LEVEL = 1;

// The world is only loaded when the player goes there.
const WorldScreen = lazy(() => import('./components/WorldScreen'));

export default function App() {
  const creator = useCharacterCreator();
  const [progress, progressActions] = useProgress();
  const clickedOn = useRef(creator.screen);
  const spot = useRef<WorldSpot | null>(null);

  return (
    <main className="app" onClickCapture={(event) => {
      // The rest of a double click must not press a button of the screen that its first click opened.
      if (event.detail <= 1) clickedOn.current = creator.screen;
      else if (clickedOn.current !== creator.screen) {
        event.stopPropagation();
        return;
      }
      if ((event.target as Element).closest('button:not(.slot-box)')) playSound('click');
    }}>
      {creator.screen === 'title' ? (
        <TitleScreen onStart={creator.start} onCustomize={() => creator.customize('title')} />
      ) : creator.screen === 'world' ? (
        <Suspense fallback={<p className="world-note" role="status">Memuat…</p>}>
          <WorldScreen
            appearance={creator.appearance}
            spot={spot.current}
            plotLevel={START_LEVEL}
            progress={progress}
            actions={progressActions}
            onSpotChange={(place) => { spot.current = place; }}
            onCustomize={() => creator.customize('world')}
            onTitle={creator.openTitle}
            onWardrobe={creator.openWardrobe}
          />
        </Suspense>
      ) : creator.screen === 'creator' ? (
        <CharacterCreator
          appearance={creator.appearance}
          activeSlot={creator.activeSlot}
          status={creator.status}
          onGenderChange={creator.selectGender}
          onDirectionChange={creator.selectDirection}
          onHeightChange={creator.selectHeight}
          onCosmeticChange={creator.selectCosmetic}
          onHairColorChange={creator.selectHairColor}
          onHairHighlightChange={creator.selectHairHighlight}
          onSkinColorChange={creator.selectSkinColor}
          onSlotChange={creator.setActiveSlot}
          onSave={creator.save}
          onLoad={creator.load}
          onRandomize={creator.randomize}
          onReset={creator.reset}
          onConfirm={creator.confirm}
          cameFrom={creator.creatorFrom}
          onBack={creator.leaveCreator}
        />
      ) : (
        <CatalogScreen
          appearance={creator.appearance}
          activeCategory={creator.activeCatalogCategory}
          status={creator.status}
          onCategoryChange={creator.setActiveCatalogCategory}
          onDirectionChange={creator.selectDirection}
          onSelectItem={creator.selectCosmetic}
          onEdit={creator.edit}
          onReset={creator.resetOutfit}
          onSave={creator.save}
          onEnterWorld={creator.enterWorld}
          atWardrobe={creator.atWardrobe}
        />
      )}
    </main>
  );
}
