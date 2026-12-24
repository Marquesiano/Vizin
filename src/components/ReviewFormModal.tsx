import { useState } from 'react';
import { Star, X } from 'lucide-react';
import {
  Agency,
  Property,
  ResidentReview,
  ResidentStatus,
  ReviewCategoryScores,
} from '../types/rental';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface ReviewFormModalProps {
  isOpen: boolean;
  properties: Property[];
  agencies: Agency[];
  initialPropertyId: string | null;
  onClose: () => void;
  onSubmit: (review: Omit<ResidentReview, 'id' | 'createdAt' | 'isUserCreated'>) => void;
}

const DEFAULT_CATEGORIES: ReviewCategoryScores = {
  silence: 4,
  light: 4,
  maintenance: 4,
  location: 4,
  agencyService: 4,
};

const CATEGORY_FIELDS: Array<{ key: keyof ReviewCategoryScores; label: string }> = [
  { key: 'silence', label: 'Silêncio' },
  { key: 'light', label: 'Luz e ventilação' },
  { key: 'maintenance', label: 'Manutenção' },
  { key: 'location', label: 'Localização e segurança' },
  { key: 'agencyService', label: 'Atendimento da imobiliária' },
];

export function ReviewFormModal({
  isOpen,
  properties,
  agencies,
  initialPropertyId,
  onClose,
  onSubmit,
}: ReviewFormModalProps) {
  const [propertyId, setPropertyId] = useState(
    initialPropertyId || properties[0]?.id || '',
  );
  const [rating, setRating] = useState(5);
  const [categories, setCategories] = useState<ReviewCategoryScores>(DEFAULT_CATEGORIES);
  const [authorName, setAuthorName] = useState('');
  const [status, setStatus] = useState<ResidentStatus>(ResidentStatus.FORMER);
  const [stayDuration, setStayDuration] = useState('');
  const [pros, setPros] = useState('');
  const [cons, setCons] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  const { shouldRender, isClosing } = useAnimatedMount(isOpen, 200);
  if (!shouldRender) return null;

  const agencyMap = new Map(agencies.map((a) => [a.id, a]));
  const selectedProperty = properties.find((p) => p.id === propertyId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) {
      setError('Escolha o imóvel que você deseja avaliar.');
      return;
    }
    if (!authorName.trim()) {
      setError('Informe seu nome ou apelido.');
      return;
    }
    if (comment.trim().length < 15) {
      setError('Escreva um breve relato com pelo menos 15 caracteres.');
      return;
    }
    setError('');
    onSubmit({
      propertyId,
      authorName: authorName.trim(),
      status,
      stayDuration: stayDuration.trim(),
      rating,
      categories,
      pros: pros.trim(),
      cons: cons.trim(),
      comment: comment.trim(),
    });
    setAuthorName('');
    setStayDuration('');
    setPros('');
    setCons('');
    setComment('');
    setRating(5);
    setCategories(DEFAULT_CATEGORIES);
  };

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-end md:items-center justify-center bg-black/50 backdrop-blur-[2px] ${
        isClosing ? 'fade-exit' : 'fade-enter'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div
        className={`flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-3xl md:rounded-2xl bg-surface shadow-2xl overflow-hidden ${
          isClosing ? 'sheet-exit' : 'sheet-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
          <h2 id="review-modal-title" className="font-display text-lg font-semibold text-ink">
            Avaliar experiência de moradia
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar avaliação"
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
            <div>
              <label htmlFor="review-property" className="block text-sm font-semibold text-ink mb-2">
                Imóvel avaliado
              </label>
              <select
                id="review-property"
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full h-11 rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {properties.map((p) => {
                  const ag = agencyMap.get(p.agencyId);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.neighborhood} — {p.title} ({ag?.name})
                    </option>
                  );
                })}
              </select>
              {selectedProperty && (
                <p className="mt-1 text-xs text-ink-subtle">
                  Gerenciado por {agencyMap.get(selectedProperty.agencyId)?.name}
                </p>
              )}
            </div>

            <div>
              <span className="block text-sm font-semibold text-ink mb-2">
                Nota geral para o imóvel
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} ${star === 1 ? 'estrela' : 'estrelas'}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-canvas transition-colors"
                  >
                    <Star
                      className={`h-7 w-7 ${
                        star <= rating
                          ? 'fill-star-fill text-star-fill'
                          : 'text-line-strong'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-sm font-medium text-ink-muted tabular-nums">
                  {rating}/5
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="review-author" className="block text-sm font-semibold text-ink mb-1.5">
                  Seu nome ou apelido
                </label>
                <input
                  id="review-author"
                  type="text"
                  maxLength={60}
                  placeholder="Ex.: Mariana S."
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="review-duration" className="block text-sm font-semibold text-ink mb-1.5">
                  Tempo no local (opcional)
                </label>
                <input
                  id="review-duration"
                  type="text"
                  maxLength={40}
                  placeholder="Ex.: 1 ano e 6 meses"
                  value={stayDuration}
                  onChange={(e) => setStayDuration(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-ink mb-2">
                Sua relação com o imóvel
              </span>
              <div className="flex flex-wrap gap-2">
                {Object.values(ResidentStatus).map((item) => {
                  const active = status === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setStatus(item)}
                      className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-accent text-white'
                          : 'bg-canvas text-ink-muted hover:text-ink border border-line'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-sm font-semibold text-ink mb-1.5">
                Como foi sua experiência?
              </label>
              <textarea
                id="review-comment"
                rows={3}
                maxLength={600}
                placeholder="Conte como é o barulho, sol, vizinhança, manutenção do prédio e o atendimento da imobiliária."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl border border-line-strong px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="review-pros" className="block text-sm font-semibold text-ink mb-1.5">
                  Pontos positivos (opcional)
                </label>
                <input
                  id="review-pros"
                  type="text"
                  maxLength={200}
                  placeholder="Ex.: Boa ventilação, portaria atenciosa"
                  value={pros}
                  onChange={(e) => setPros(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="review-cons" className="block text-sm font-semibold text-ink mb-1.5">
                  Pontos de atenção (opcional)
                </label>
                <input
                  id="review-cons"
                  type="text"
                  maxLength={200}
                  placeholder="Ex.: Vaga apertada, barulho à noite"
                  value={cons}
                  onChange={(e) => setCons(e.target.value)}
                  className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-line">
              <span className="block text-sm font-semibold text-ink mb-3">
                Avaliação por aspecto
              </span>
              <div className="space-y-3">
                {CATEGORY_FIELDS.map(({ key, label }) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <span className="text-sm text-ink-muted">{label}</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((value) => {
                        const selected = categories[key] === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() =>
                              setCategories((prev) => ({ ...prev, [key]: value }))
                            }
                            aria-label={`${label}: nota ${value}`}
                            className={`h-9 w-9 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                              selected
                                ? 'bg-accent text-white'
                                : 'bg-canvas text-ink-muted hover:text-ink'
                            }`}
                          >
                            {value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-sm font-medium text-red-700" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 px-5 py-4 border-t border-line bg-surface pb-safe">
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
              Publicar avaliação
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
