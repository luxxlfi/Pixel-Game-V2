import { useRef } from 'react';
import { CatalogScreen } from './components/CatalogScreen';
import { CharacterCreator } from './components/CharacterCreator';
import { useCharacterCreator } from './hooks/useCharacterCreator';

export default function App() {
  const creator = useCharacterCreator();
  const clickedOn = useRef(creator.screen);

  return (
    <main className="app" onClickCapture={(event) => {
      // The rest of a double click must not press a button of the screen that its first click opened.
      if (event.detail <= 1) clickedOn.current = creator.screen;
      else if (clickedOn.current !== creator.screen) event.stopPropagation();
    }}>
      {creator.screen === 'creator' ? (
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
        />
      )}
    </main>
  );
}
