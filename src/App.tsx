import { CatalogScreen } from './components/CatalogScreen';
import { CharacterCreator } from './components/CharacterCreator';
import { useCharacterCreator } from './hooks/useCharacterCreator';

export default function App() {
  const creator = useCharacterCreator();

  return (
    <main className="app">
      {creator.screen === 'creator' ? (
        <CharacterCreator
          appearance={creator.appearance}
          activeTab={creator.activeCreatorTab}
          activeSlot={creator.activeSlot}
          status={creator.status}
          onTabChange={creator.setActiveCreatorTab}
          onGenderChange={creator.selectGender}
          onDirectionChange={creator.selectDirection}
          onHeightChange={creator.selectHeight}
          onCosmeticChange={creator.selectCosmetic}
          onHairColorChange={creator.selectHairColor}
          onHairHighlightChange={creator.selectHairHighlight}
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
          onEdit={() => creator.setScreen('creator')}
          onReset={creator.resetOutfit}
          onSave={creator.save}
        />
      )}
    </main>
  );
}
