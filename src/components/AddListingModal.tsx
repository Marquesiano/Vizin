import { useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2, X } from 'lucide-react';
import {
  Agency,
  Property,
  PropertyPhoto,
  PropertyType,
  RegionSelection,
} from '../types/rental';
import { compressImageFile, isSafeHttpUrl } from '../utils/storage';

interface AddListingModalProps {
  isOpen: boolean;
  agencies: Agency[];
  currentRegion: RegionSelection;
  onClose: () => void;
  onSubmit: (property: Property) => void;
}

export function AddListingModal({
  isOpen,
  agencies,
  currentRegion,
  onClose,
  onSubmit,
}: AddListingModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<PropertyType>(PropertyType.APARTMENT);
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [streetHint, setStreetHint] = useState('');
  const [rent, setRent] = useState('');
  const [condoFee, setCondoFee] = useState('0');
  const [iptu, setIptu] = useState('0');
  const [areaSqm, setAreaSqm] = useState('');
  const [bedrooms, setBedrooms] = useState('2');
  const [bathrooms, setBathrooms] = useState('1');
  const [parkingSpots, setParkingSpots] = useState('1');
  const [petFriendly, setPetFriendly] = useState(true);
  const [furnished, setFurnished] = useState(false);
  const [description, setDescription] = useState('');

  const [photos, setPhotos] = useState<PropertyPhoto[]>([]);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const cityName = currentRegion.label.split(',')[0].trim() || 'Itajaí';

  const handleFilesSelected = async (files: FileList) => {
    setError('');
    setIsProcessingPhotos(true);
    try {
      const incoming = Array.from(files).slice(0, 12);
      const compressed: PropertyPhoto[] = [];
      for (const file of incoming) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFile(file);
        compressed.push({ url: dataUrl, caption: file.name.replace(/\.[^.]+$/, '') });
      }
      setPhotos((prev) => [...prev, ...compressed].slice(0, 12));
    } catch {
      setError('Não foi possível processar uma das imagens selecionadas.');
    } finally {
      setIsProcessingPhotos(false);
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = photoUrlInput.trim();
    if (!isSafeHttpUrl(trimmed)) {
      setError('Cole um link de imagem válido começando com https:// ou http://.');
      return;
    }
    setError('');
    setPhotos((prev) => [...prev, { url: trimmed, caption: 'Foto original' }].slice(0, 12));
    setPhotoUrlInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Informe o título do imóvel.');
      return;
    }
    if (!neighborhood.trim()) {
      setError('Informe o bairro.');
      return;
    }
    const rentValue = Number(rent.replace(/\D/g, ''));
    if (!Number.isFinite(rentValue) || rentValue <= 0) {
      setError('Informe o valor do aluguel mensal.');
      return;
    }
    if (sourceUrl.trim() && !isSafeHttpUrl(sourceUrl.trim())) {
      setError('O link da publicação original deve começar com https:// ou http://.');
      return;
    }
    if (photos.length === 0) {
      setError('Adicione pelo menos 1 foto original da publicação.');
      return;
    }

    const today = new Date();
    const isoDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      '0',
    )}-${String(today.getDate()).padStart(2, '0')}`;

    const newProperty: Property = {
      id: `user-prop-${Date.now()}`,
      agencyId: agencies[0]?.id ?? 'barranorte',
      agencyNameOverride: sourceLabel.trim() || 'Publicação adicionada',
      title: title.trim(),
      type,
      neighborhood: neighborhood.trim(),
      city: cityName,
      streetHint: streetHint.trim() || `${neighborhood.trim()}, ${cityName}`,
      rent: rentValue,
      condoFee: Number(condoFee.replace(/\D/g, '')) || 0,
      iptu: Number(iptu.replace(/\D/g, '')) || 0,
      areaSqm: Number(areaSqm.replace(/\D/g, '')) || 60,
      bedrooms: Math.max(0, Number(bedrooms) || 0),
      bathrooms: Math.max(1, Number(bathrooms) || 1),
      parkingSpots: Math.max(0, Number(parkingSpots) || 0),
      furnished,
      petFriendly,
      imageUrl: photos[0].url,
      imageAlt: title.trim(),
      images: photos,
      sourceUrl: sourceUrl.trim() || undefined,
      sourceLabel: sourceLabel.trim() || undefined,
      isUserCreated: true,
      description:
        description.trim() ||
        `Imóvel cadastrado com fotos originais da publicação${
          sourceLabel.trim() ? ` (${sourceLabel.trim()})` : ''
        }.`,
      highlights: [
        'Fotos originais da publicação',
        ...(petFriendly ? ['Aceita pets'] : []),
        ...(furnished ? ['Mobiliado'] : []),
      ],
      availableSince: isoDate,
      lat: currentRegion.lat + (Math.random() - 0.5) * 0.014,
      lng: currentRegion.lng + (Math.random() - 0.5) * 0.014,
    };

    onSubmit(newProperty);
    setTitle('');
    setSourceLabel('');
    setSourceUrl('');
    setNeighborhood('');
    setStreetHint('');
    setRent('');
    setCondoFee('0');
    setIptu('0');
    setAreaSqm('');
    setDescription('');
    setPhotos([]);
    setPhotoUrlInput('');
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end md:items-center justify-center bg-black/50 backdrop-blur-[2px] fade-enter"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-listing-title"
    >
      <div
        className="sheet-enter flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-3xl md:rounded-2xl bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line shrink-0">
          <div>
            <h2 id="add-listing-title" className="font-display text-lg font-semibold text-ink">
              Adicionar anúncio original
            </h2>
            <p className="text-xs text-ink-muted">
              Cole o link da imobiliária ou do Facebook e suba todas as fotos originais.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
            {/* Photos Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Fotos originais da publicação ({photos.length}/12)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      void handleFilesSelected(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={isProcessingPhotos}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-accent-soft px-3 text-xs font-semibold text-accent hover:bg-[#dceee8] transition-colors"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>{isProcessingPhotos ? 'Processando...' : 'Enviar do celular/PC'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Link2
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-subtle"
                    aria-hidden="true"
                  />
                  <input
                    type="url"
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="Ou cole a URL direta de uma foto (https://...)"
                    className="w-full h-11 rounded-xl border border-line-strong pl-9 pr-3 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddPhotoUrl}
                  className="min-h-[44px] rounded-xl border border-line-strong bg-surface hover:bg-canvas px-4 text-xs font-semibold text-ink transition-colors whitespace-nowrap shrink-0"
                >
                  Adicionar
                </button>
              </div>

              {photos.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {photos.map((photo, idx) => (
                    <div
                      key={`${photo.url.slice(0, 20)}-${idx}`}
                      className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-canvas"
                    >
                      <img
                        src={photo.url}
                        alt={`Prévia ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remover foto ${idx + 1}`}
                        className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Source Link & Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="listing-source-name" className="block text-sm font-semibold text-ink mb-1.5">
                  Imobiliária ou origem
                </label>
                <input
                  id="listing-source-name"
                  type="text"
                  placeholder="Ex.: Brava Norte, Facebook Marketplace"
                  value={sourceLabel}
                  onChange={(e) => setSourceLabel(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="listing-source-url" className="block text-sm font-semibold text-ink mb-1.5">
                  Link do anúncio original
                </label>
                <input
                  id="listing-source-url"
                  type="url"
                  placeholder="https://..."
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="listing-title" className="block text-sm font-semibold text-ink mb-1.5">
                Título do imóvel
              </label>
              <input
                id="listing-title"
                type="text"
                placeholder="Ex.: Apartamento 2 quartos com sacada na Fazenda"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="listing-type" className="block text-sm font-semibold text-ink mb-1.5">
                  Tipo
                </label>
                <select
                  id="listing-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as PropertyType)}
                  className="w-full h-11 rounded-xl border border-line-strong bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  {Object.values(PropertyType).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="listing-neighborhood" className="block text-sm font-semibold text-ink mb-1.5">
                  Bairro ({cityName})
                </label>
                <input
                  id="listing-neighborhood"
                  type="text"
                  placeholder="Ex.: Fazenda"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="listing-area" className="block text-sm font-semibold text-ink mb-1.5">
                  Área (m²)
                </label>
                <input
                  id="listing-area"
                  type="number"
                  min={1}
                  placeholder="70"
                  value={areaSqm}
                  onChange={(e) => setAreaSqm(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink tabular-nums placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="listing-rent" className="block text-sm font-semibold text-ink mb-1.5">
                  Aluguel (R$)
                </label>
                <input
                  id="listing-rent"
                  type="number"
                  min={1}
                  placeholder="2800"
                  value={rent}
                  onChange={(e) => setRent(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3 text-sm text-ink tabular-nums placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="listing-condo" className="block text-sm font-semibold text-ink mb-1.5">
                  Condomínio
                </label>
                <input
                  id="listing-condo"
                  type="number"
                  min={0}
                  value={condoFee}
                  onChange={(e) => setCondoFee(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3 text-sm text-ink tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="listing-iptu" className="block text-sm font-semibold text-ink mb-1.5">
                  IPTU mensal
                </label>
                <input
                  id="listing-iptu"
                  type="number"
                  min={0}
                  value={iptu}
                  onChange={(e) => setIptu(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3 text-sm text-ink tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="listing-beds" className="block text-sm font-semibold text-ink mb-1.5">
                  Quartos
                </label>
                <input
                  id="listing-beds"
                  type="number"
                  min={0}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3 text-sm text-ink tabular-nums focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="listing-baths" className="block text-sm font-semibold text-ink mb-1.5">
                  Banheiros
                </label>
                <input
                  id="listing-baths"
                  type="number"
                  min={1}
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3 text-sm text-ink tabular-nums focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="listing-parking" className="block text-sm font-semibold text-ink mb-1.5">
                  Vagas
                </label>
                <input
                  id="listing-parking"
                  type="number"
                  min={0}
                  value={parkingSpots}
                  onChange={(e) => setParkingSpots(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3 text-sm text-ink tabular-nums focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm text-ink cursor-pointer min-h-[40px]">
                <input
                  type="checkbox"
                  checked={petFriendly}
                  onChange={(e) => setPetFriendly(e.target.checked)}
                  className="h-4 w-4 accent-[#0f5c4d]"
                />
                Aceita pets
              </label>
              <label className="flex items-center gap-2 text-sm text-ink cursor-pointer min-h-[40px]">
                <input
                  type="checkbox"
                  checked={furnished}
                  onChange={(e) => setFurnished(e.target.checked)}
                  className="h-4 w-4 accent-[#0f5c4d]"
                />
                Mobiliado
              </label>
            </div>

            <div>
              <label htmlFor="listing-street" className="block text-sm font-semibold text-ink mb-1.5">
                Referência de localização (opcional)
              </label>
              <input
                id="listing-street"
                type="text"
                placeholder="Ex.: Próximo à Beira-Rio"
                value={streetHint}
                onChange={(e) => setStreetHint(e.target.value)}
                className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div>
              <label htmlFor="listing-desc" className="block text-sm font-semibold text-ink mb-1.5">
                Descrição (opcional)
              </label>
              <textarea
                id="listing-desc"
                rows={3}
                placeholder="Detalhes copiados da publicação original..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-line-strong px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 resize-none"
              />
            </div>

            {error && (
              <p className="text-sm font-medium text-red-700" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 px-5 py-4 border-t border-line bg-surface pb-safe shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:bg-canvas transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors"
            >
              Salvar anúncio com fotos
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
