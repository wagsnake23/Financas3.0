import React, { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import EmojiPicker, { EmojiClickData, Categories } from "emoji-picker-react";
import { Search as SearchIcon } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { BRANDS } from "@/data/brands";

interface IconPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectIcon: (icon: string) => void;
  showBrands?: boolean;
}

export const IconPickerModal: React.FC<IconPickerModalProps> = ({
  open,
  onOpenChange,
  onSelectIcon,
  showBrands = true,
}) => {
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState("emojis");
  const [searchBrandQuery, setSearchBrandQuery] = useState("");

  const filteredBrands = useMemo(() => {
    if (!showBrands) return [];
    if (!searchBrandQuery) return BRANDS;
    const q = searchBrandQuery.toLowerCase();
    return BRANDS.filter(b => b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q));
  }, [searchBrandQuery, showBrands]);

  const handleEmojiClick = (emojiData: EmojiClickData) => {
    onSelectIcon(emojiData.emoji);
    onOpenChange(false);
  };

  const handleBrandClick = (brandId: string) => {
    onSelectIcon(`brand:${brandId}`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className={cn(
          "p-0 overflow-hidden flex flex-col gap-0 !rounded-[28px] !border-2 !border-white shadow-2xl z-[120]",
          isMobile ? "w-[98vw] h-[85vh] max-h-[600px]" : "sm:max-w-[500px] h-[600px]"
        )}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="h-14 shrink-0 flex items-center justify-center border-b bg-gray-50/50">
          <DialogTitle className="font-black text-center text-lg">
            Escolha um Ícone
          </DialogTitle>
        </div>

        <div className="flex-1 bg-white flex flex-col overflow-hidden">
          {showBrands ? (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full h-full flex flex-col">
              <div className="px-4 pt-3 pb-2 shrink-0">
                <TabsList className="w-full grid grid-cols-2 bg-gray-100 p-1 rounded-xl h-12">
                  <TabsTrigger value="emojis" className="rounded-lg text-sm sm:text-base font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm h-full">
                    😀 Emojis
                  </TabsTrigger>
                  <TabsTrigger value="brands" className="rounded-lg text-sm sm:text-base font-bold data-[state=active]:bg-white data-[state=active]:shadow-sm h-full flex items-center gap-2">
                    <span>🏢</span> Marcas
                  </TabsTrigger>
                </TabsList>
              </div>

              <div className="flex-1 relative overflow-hidden">
                <TabsContent value="emojis" className="absolute inset-0 m-0 border-none outline-none data-[state=inactive]:hidden flex justify-center">
                  <EmojiPicker
                    onEmojiClick={handleEmojiClick}
                    width="100%"
                    height="100%"
                    autoFocusSearch={false}
                    searchDisabled={false}
                    previewConfig={{ showPreview: false }}
                    skinTonesDisabled={true}
                    searchPlaceholder="Buscar emojis..."
                    categories={[
                      { name: 'Sugeridos', category: Categories.SUGGESTED },
                      { name: 'Smileys', category: Categories.SMILEYS_PEOPLE },
                      { name: 'Animais', category: Categories.ANIMALS_NATURE },
                      { name: 'Comida', category: Categories.FOOD_DRINK },
                      { name: 'Viagens', category: Categories.TRAVEL_PLACES },
                      { name: 'Atividades', category: Categories.ACTIVITIES },
                      { name: 'Objetos', category: Categories.OBJECTS },
                      { name: 'Símbolos', category: Categories.SYMBOLS },
                    ]}
                  />
                </TabsContent>

                <TabsContent value="brands" className="absolute inset-0 m-0 flex flex-col data-[state=inactive]:hidden bg-white">
                  <div className="px-4 pb-3 shrink-0">
                    <div className="relative">
                      <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        type="text"
                        placeholder="Buscar marcas..."
                        value={searchBrandQuery}
                        onChange={(e) => setSearchBrandQuery(e.target.value)}
                        className="w-full pl-9 h-11 bg-gray-100/50 border-gray-200 rounded-xl focus-visible:ring-1 focus-visible:ring-gray-300"
                      />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto px-4 pb-4">
                    <div className="grid grid-cols-4 sm:grid-cols-4 gap-2">
                      {filteredBrands.map(brand => (
                        <button
                          key={brand.id}
                          type="button"
                          onClick={() => handleBrandClick(brand.id)}
                          className="flex flex-col items-center justify-start gap-2 p-2 rounded-xl border-2 border-transparent hover:border-blue-100 hover:bg-blue-50/50 active:scale-95 transition-all group"
                        >
                          <div className="w-12 h-12 bg-gray-50 rounded-lg flex items-center justify-center group-hover:bg-white transition-colors p-2 shadow-sm border border-gray-100">
                            <img src={brand.icon} alt={brand.name} className="w-full h-full object-contain" />
                          </div>
                          <span className="text-[10px] sm:text-[11px] font-semibold text-center text-gray-600 leading-tight line-clamp-2 w-full px-1">
                            {brand.name}
                          </span>
                        </button>
                      ))}
                      {filteredBrands.length === 0 && (
                        <div className="col-span-4 py-8 text-center text-gray-500 text-sm">
                          Nenhuma marca encontrada para "{searchBrandQuery}"
                        </div>
                      )}
                    </div>
                  </div>
                </TabsContent>
              </div>
            </Tabs>
          ) : (
            <div className="flex-1 relative overflow-hidden flex justify-center">
              <EmojiPicker
                onEmojiClick={handleEmojiClick}
                width="100%"
                height="100%"
                autoFocusSearch={false}
                searchDisabled={false}
                previewConfig={{ showPreview: false }}
                skinTonesDisabled={true}
                searchPlaceholder="Buscar emojis..."
                categories={[
                  { name: 'Sugeridos', category: Categories.SUGGESTED },
                  { name: 'Smileys', category: Categories.SMILEYS_PEOPLE },
                  { name: 'Animais', category: Categories.ANIMALS_NATURE },
                  { name: 'Comida', category: Categories.FOOD_DRINK },
                  { name: 'Viagens', category: Categories.TRAVEL_PLACES },
                  { name: 'Atividades', category: Categories.ACTIVITIES },
                  { name: 'Objetos', category: Categories.OBJECTS },
                  { name: 'Símbolos', category: Categories.SYMBOLS },
                ]}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
