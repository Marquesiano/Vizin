import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  MessageSquareReply,
  Mail,
  Phone,
  Pin,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Agency,
  Property,
  RatingAggregate,
  ReputationGateIntent,
  ResidentReview,
  ReviewSummary,
  VisitRequest,
} from '../types/rental';
import {
  formatBRL,
  formatDatePT,
  formatRating,
  getTotalMonthly,
  isSafeHttpUrl,
} from '../utils/storage';
import { PhotoGallery } from './PhotoGallery';
import { AgencyBadgeChips, AgencyBadgeId } from './AgencyBadges';
import { LiveViewersBadge } from './LiveViewersBadge';

interface PropertyDetailModalProps {
  property: Property;
  agency: Agency;
  reviews: ResidentReview[];
  summary: ReviewSummary;
  isSaved: boolean;
  existingVisits: VisitRequest[];
  isUploadingPhotos?: boolean;
  isClosing?: boolean;
  isAgencyClaimed?: boolean;
  isResponding?: boolean;
  badges?: AgencyBadgeId[];
  viewCount?: number;
  liveViewerCount?: number;
  dislikedCount?: number;
  likedCount?: number;
  agencyRating?: RatingAggregate;
  onOpenAgencyRating?: (initialStep?: 'ask' | 'rate') => void;
  onClose: () => void;
  onToggleSave: (propertyId: string) => void;
  onOpenReview: (propertyId: string) => void;
  onDeleteReview: (reviewId: string) => void;
  onRequestVisit: (request: Omit<VisitRequest, 'id' | 'createdAt'>) => void;
  onFilterByAgency: (agencyId: string) => void;
  onAddPhotos: (propertyId: string, files: FileList) => void;
  onDeleteProperty?: (propertyId: string) => void;
  onOpenReputationGate: (
    agency: Agency,
    intent: ReputationGateIntent,
    review?: ResidentReview | null,
  ) => void;
}

const CATEGORY_LABELS: Array<{ key: keyof ReviewSummary['categories']; label: string }> = [
  { key: 'silence', label: 'Silêncio' },
  { key: 'light', label: 'Luz e ventilação' },
  { key: 'maintenance', label: 'Manutenção do imóvel' },
  { key: 'location', label: 'Localização e segurança' },
  { key: 'agencyService', label: 'Atendimento da imobiliária' },
];

export function PropertyDetailModal({
  property,
  agency,
  reviews,
  summary,
  isSaved,
  existingVisits,
  isUploadingPhotos = false,
  isClosing = false,
  isAgencyClaimed = false,
  isResponding = false,
  badges = [],
  viewCount = 0,
  liveViewerCount = 0,
  dislikedCount = 0,
  likedCount = 0,
  agencyRating,
  onOpenAgencyRating,
  onClose,
  onToggleSave,
  onOpenReview,
  onDeleteReview,
  onRequestVisit,
  onFilterByAgency,
  onAddPhotos,
  onDeleteProperty,
  onOpenReputationGate,
}: PropertyDetailModalProps) {
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [preferredPeriod, setPreferredPeriod] = useState<'Manhã' | 'Tarde' | 'Sábado'>('Tarde');
  const [visitMessage, setVisitMessage] = useState('');
  const [visitError, setVisitError] = useState('');
  const [visitSuccess, setVisitSuccess] = useState(false);
  const contactCardRef = useRef<HTMLDivElement>(null);

  const handleJumpToContact = () => {
    setShowVisitForm(true);
    setVisitSuccess(false);
    window.setTimeout(() => {
      contactCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const totalMonthly = getTotalMonthly(property);
  const propertyVisits = existingVisits.filter((v) => v.propertyId === property.id);
  const displayPhone = property.contactPhone || agency.phone;
  const telDigits = displayPhone.replace(/\D/g, '');
  const telHref = telDigits.length >= 10 ? `tel:+55${telDigits.replace(/^55/, '')}` : '';
  const rawWhatsappBase =
    property.whatsappUrl || (agency.whatsapp ? `https://wa.me/${agency.whatsapp}` : '');
  const safeWhatsappBase =
    rawWhatsappBase && isSafeHttpUrl(rawWhatsappBase) ? rawWhatsappBase : '';
  const whatsappHref = safeWhatsappBase
    ? `${safeWhatsappBase}${safeWhatsappBase.includes('?') ? '&' : '?'}text=${encodeURIComponent(
        `Olá! Vi o imóvel "${property.title}" (${property.neighborhood}, ${property.city}) no Vizin e gostaria de mais informações.`,
      )}`
    : '';

  const handleVisitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorName.trim() || !visitorPhone.trim()) {
      setVisitError('Informe seu nome e telefone para contato.');
      return;
    }
    setVisitError('');
    onRequestVisit({
      propertyId: property.id,
      agencyId: agency.id,
      name: visitorName.trim(),
      phone: visitorPhone.trim(),
      preferredPeriod,
      message: visitMessage.trim(),
    });
    setVisitSuccess(true);
    setShowVisitForm(false);
    setVisitorName('');
    setVisitorPhone('');
    setVisitMessage('');
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-[2px] ${
        isClosing ? 'fade-exit' : 'fade-enter'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="property-detail-title"
    >
      <div
        className={`flex h-full md:h-[90vh] w-full max-w-5xl flex-col bg-surface md:rounded-2xl shadow-2xl overflow-hidden ${
          isClosing ? 'detail-exit' : 'detail-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/95 backdrop-blur-md px-3 md:px-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Voltar para a lista"
            className="flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-2 text-sm font-medium text-ink hover:bg-canvas transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden sm:inline">Voltar</span>
          </button>

          <p className="truncate text-sm font-semibold text-ink">
            {property.neighborhood} · {property.type}
          </p>

          <button
            type="button"
            onClick={() => onToggleSave(property.id)}
            aria-label={isSaved ? 'Remover dos salvos' : 'Salvar imóvel'}
            aria-pressed={isSaved}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-canvas transition-colors shrink-0"
          >
            <Heart
              className={`h-5 w-5 ${
                isSaved ? 'fill-[#0f5c4d] text-[#0f5c4d]' : 'text-ink'
              }`}
              strokeWidth={1.9}
            />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7">
              <PhotoGallery
                title={property.title}
                photos={property.images}
              />

              <div className="px-5 py-6 md:px-7 space-y-6">
                <div className="space-y-3">
                  {liveViewerCount > 0 && (
                    <LiveViewersBadge
                      count={liveViewerCount}
                      variant="banner"
                      purpose={property.purpose}
                    />
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    {!property.agencyNameOverride && whatsappHref ? (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 min-w-[200px] min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-5 text-sm font-semibold text-white shadow-sm transition-colors active:scale-[0.99]"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Entrar em contato no WhatsApp</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={handleJumpToContact}
                        className="inline-flex flex-1 min-w-[200px] min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-5 text-sm font-semibold text-white shadow-sm transition-colors active:scale-[0.99]"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Entrar em contato</span>
                      </button>
                    )}

                    {!property.agencyNameOverride && telHref && (
                      <a
                        href={telHref}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface hover:bg-canvas px-4 text-sm font-semibold text-ink transition-colors tabular-nums"
                      >
                        <Phone className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                        <span>{displayPhone}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-2 rounded-lg border border-accent/20 bg-accent-soft/75 px-3 py-1.5">
                        <Building2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                        <span className="font-display text-sm font-bold text-ink">
                          {property.agencyNameOverride || agency.name}
                        </span>
                      </div>
                      {agencyRating && agencyRating.count > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink tabular-nums">
                          <Star
                            className="h-3.5 w-3.5 fill-star-fill text-star-fill shrink-0"
                            aria-hidden="true"
                          />
                          <span>{formatRating(agencyRating.average)}</span>
                          <span className="font-normal text-ink-subtle">
                            ({agencyRating.count})
                          </span>
                        </span>
                      )}
                      {onOpenAgencyRating && (
                        <button
                          type="button"
                          onClick={() => onOpenAgencyRating('rate')}
                          className="text-xs font-semibold text-accent hover:underline whitespace-nowrap cursor-pointer"
                        >
                          {agencyRating?.userRating
                            ? `Sua nota: ${agencyRating.userRating}★ · Alterar`
                            : 'Avaliar imobiliária'}
                        </button>
                      )}
                    </div>
                    {property.isUserCreated && onDeleteProperty && (
                      <button
                        type="button"
                        onClick={() => onDeleteProperty(property.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remover anúncio</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-medium text-ink-muted">
                    {property.neighborhood}, {property.city}
                  </p>
                  <h1
                    id="property-detail-title"
                    className="mt-1 font-display text-2xl md:text-[28px] font-bold leading-tight text-ink text-balance"
                  >
                    {property.title}
                  </h1>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
                    <MapPin className="h-4 w-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                    <span>{property.streetHint}</span>
                  </p>

                  <div className="mt-4 rounded-xl border border-line bg-canvas/70 px-4 py-3">
                    <div className="space-y-1.5 text-xs leading-snug tabular-nums">
                      <p className="flex items-center gap-1.5 text-ink-muted">
                        <Eye className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                        <span>
                          <strong className="font-semibold text-ink">{viewCount}</strong>{' '}
                          {viewCount === 1 ? 'pessoa acessou' : 'pessoas acessaram'} esta página
                        </span>
                      </p>
                      <p
                        className={`flex items-center gap-1.5 ${
                          dislikedCount > 0 ? 'font-medium text-[#9a3e17]' : 'text-ink-subtle'
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          <strong className="font-semibold">{dislikedCount}</strong>{' '}
                          {dislikedCount === 1
                            ? 'pessoa achou que o valor não compensa'
                            : 'pessoas acharam que o valor não compensa'}
                        </span>
                      </p>
                      <p
                        className={`flex items-center gap-1.5 ${
                          likedCount > 0 ? 'font-medium text-accent' : 'text-ink-subtle'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          <strong className="font-semibold">{likedCount}</strong>{' '}
                          {likedCount === 1
                            ? 'pessoa achou o valor justo e recomenda'
                            : 'pessoas acharam o valor justo e recomendam'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-3 py-4 border-y border-line tabular-nums">
                  <div>
                    <p className="text-xs text-ink-subtle">Área útil</p>
                    <p className="mt-0.5 font-display text-base font-semibold text-ink">
                      {property.areaSqm} m²
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-subtle">Quartos</p>
                    <p className="mt-0.5 font-display text-base font-semibold text-ink">
                      {property.bedrooms} {property.bedrooms === 1 ? 'quarto' : 'quartos'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-subtle">Banheiros</p>
                    <p className="mt-0.5 font-display text-base font-semibold text-ink">
                      {property.bathrooms} {property.bathrooms === 1 ? 'banheiro' : 'banheiros'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-subtle">Garagem</p>
                    <p className="mt-0.5 font-display text-base font-semibold text-ink">
                      {property.parkingSpots > 0
                        ? `${property.parkingSpots} ${property.parkingSpots === 1 ? 'vaga' : 'vagas'}`
                        : 'Sem vaga'}
                    </p>
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Sobre o imóvel
                  </h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-muted max-w-[65ch]">
                    {property.description}
                  </p>
                  <p className="mt-3 text-xs text-ink-subtle">
                    {property.floor ? `${property.floor}º andar · ` : 'Térreo · '}
                    {property.furnished ? 'Mobiliado · ' : 'Sem mobília · '}
                    {property.petFriendly ? 'Aceita pets' : 'Não aceita pets'}
                  </p>
                </div>

                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Destaques
                  </h2>
                  <ul className="mt-3 grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-ink-muted">
                    {property.highlights.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <section
                  aria-labelledby="reviews-section-title"
                  className="pt-6 border-t border-line"
                >
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2
                        id="reviews-section-title"
                        className="font-display text-xl font-bold text-ink"
                      >
                        Avaliações de moradores
                      </h2>
                      <p className="mt-1 text-sm text-ink-muted">
                        Relatos independentes de quem já morou ou visitou este endereço.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenReview(property.id)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-4 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
                    >
                      <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                      <span>Avaliar imóvel</span>
                    </button>
                  </div>

                  {!property.agencyNameOverride && !agency.isPartner && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-line bg-canvas/80 px-4 py-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isAgencyClaimed ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 text-accent shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Lock
                            className="mt-0.5 h-4 w-4 text-star shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <p className="text-xs leading-relaxed text-ink-muted">
                          {isAgencyClaimed ? (
                            <>
                              Reivindicação enviada para <strong className="text-ink">{agency.name}</strong>. Aguardando liberação do painel de respostas.
                            </>
                          ) : (
                            <>
                              Reputação aberta: <strong className="text-ink">{agency.name}</strong> ainda não ativou o direito de resposta nem o destaque de elogios.
                            </>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenReputationGate(agency, 'claim', null)}
                        className="text-xs font-semibold text-accent hover:underline whitespace-nowrap shrink-0"
                      >
                        {isAgencyClaimed ? 'Ver solicitação' : 'Ativar controle'}
                      </button>
                    </div>
                  )}

                  {summary.count > 0 ? (
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-6 pb-6 border-b border-line">
                      <div className={`${reviews.length > 0 ? 'sm:col-span-4' : 'sm:col-span-12'} flex flex-col justify-center space-y-2 tabular-nums text-sm`}>
                        <p className="flex items-center gap-2 font-medium text-[#9a3e17]">
                          <ThumbsDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            <strong className="font-semibold">{dislikedCount}</strong>{' '}
                            {dislikedCount === 1
                              ? 'pessoa achou que o valor não compensa'
                              : 'pessoas acharam que o valor não compensa'}
                          </span>
                        </p>
                        <p className="flex items-center gap-2 font-medium text-accent">
                          <ThumbsUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            <strong className="font-semibold">{likedCount}</strong>{' '}
                            {likedCount === 1
                              ? 'pessoa achou o valor justo e recomenda'
                              : 'pessoas acharam o valor justo e recomendam'}
                          </span>
                        </p>
                      </div>

                      {reviews.length > 0 && (
                        <div className="sm:col-span-8 space-y-2.5">
                          {CATEGORY_LABELS.map(({ key, label }) => {
                            const score = summary.categories[key];
                            const pct = Math.max(0, Math.min(100, (score / 5) * 100));
                            return (
                              <div key={key} className="flex items-center gap-3 text-sm">
                                <span className="w-40 shrink-0 text-ink-muted truncate">
                                  {label}
                                </span>
                                <div className="h-1.5 flex-1 rounded-full bg-canvas overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-accent transition-all duration-300"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="w-7 text-right font-medium text-ink tabular-nums text-xs">
                                  {formatRating(score)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-5 rounded-xl bg-canvas px-5 py-6 text-center">
                      <Star
                        className="mx-auto h-6 w-6 text-ink-subtle opacity-70"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <p className="mt-2 font-display text-base font-semibold text-ink">
                        Ainda não há avaliações para este imóvel
                      </p>
                      <p className="mt-1 text-sm text-ink-muted max-w-md mx-auto">
                        As avaliações de moradores são armazenadas aos poucos. Se você já morou ou visitou aqui, deixe o primeiro relato para ajudar o próximo inquilino.
                      </p>
                    </div>
                  )}

                  {reviews.length > 0 && (
                    <div className="mt-2 divide-y divide-line">
                      {reviews.map((review) => (
                        <article key={review.id} className="py-5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-display text-sm font-semibold text-ink">
                                {review.authorName}
                                {review.isUserCreated ? (
                                  <span className="ml-2 text-xs font-normal text-accent">
                                    Sua avaliação
                                  </span>
                                ) : null}
                              </p>
                              <p className="mt-0.5 text-xs text-ink-subtle">
                                {review.status}
                                {review.stayDuration ? ` · ${review.stayDuration}` : ''}
                                {' · '}
                                {formatDatePT(review.createdAt)}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="flex items-center gap-1 text-sm font-semibold text-ink tabular-nums">
                                <Star
                                  className="h-3.5 w-3.5 fill-star-fill text-star-fill"
                                  aria-hidden="true"
                                />
                                <span>{review.rating},0</span>
                              </div>
                              {review.isUserCreated && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteReview(review.id)}
                                  aria-label="Excluir minha avaliação"
                                  className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-subtle hover:bg-canvas hover:text-red-700 transition-colors"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="mt-3 text-[14px] leading-relaxed text-ink">
                            {review.comment}
                          </p>

                          {(review.pros || review.cons) && (
                            <div className="mt-3 space-y-1.5 text-[13px] leading-relaxed">
                              {review.pros && (
                                <p className="text-ink-muted">
                                  <span className="font-semibold text-ink">Pontos positivos: </span>
                                  {review.pros}
                                </p>
                              )}
                              {review.cons && (
                                <p className="text-ink-muted">
                                  <span className="font-semibold text-ink">Pontos de atenção: </span>
                                  {review.cons}
                                </p>
                              )}
                            </div>
                          )}

                          {review.agencyReply ? (
                            <div className="mt-3 rounded-xl border border-accent/20 bg-accent-soft/65 px-3.5 py-2.5 text-[13px]">
                              <p className="text-xs font-semibold text-accent">
                                Resposta oficial · {review.agencyReply.authorName}
                              </p>
                              <p className="mt-1 text-ink leading-relaxed">
                                {review.agencyReply.message}
                              </p>
                            </div>
                          ) : (
                            !property.agencyNameOverride &&
                            !agency.isPartner && (
                              <div className="mt-3 pt-2.5 border-t border-line/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="inline-flex items-center gap-1.5 text-ink-subtle">
                                  <Lock className="h-3 w-3 text-star shrink-0" aria-hidden="true" />
                                  <span>Resposta da imobiliária bloqueada</span>
                                </span>
                                <div className="flex items-center gap-3">
                                  {review.rating >= 4 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenReputationGate(agency, 'pin', review)
                                      }
                                      className="inline-flex items-center gap-1 font-medium text-ink-muted hover:text-accent transition-colors"
                                    >
                                      <Pin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      <span>Fixar elogio</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenReputationGate(agency, 'reply', review)
                                    }
                                    className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                                  >
                                    <MessageSquareReply className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>Responder como {agency.name}</span>
                                  </button>
                                </div>
                              </div>
                            )
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>

            <aside className="lg:col-span-5 px-5 pb-8 lg:p-6 lg:sticky lg:top-14 space-y-5">
              <div ref={contactCardRef} className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs text-ink-subtle">
                      {property.purpose === 'sale' ? 'Valor de venda' : 'Total mensal estimado'}
                    </p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-ink tabular-nums">
                      {formatBRL(totalMonthly)}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm tabular-nums">
                  <div className="flex items-center justify-between text-ink-muted">
                    <dt>{property.purpose === 'sale' ? 'Valor de venda' : 'Aluguel'}</dt>
                    <dd className="font-medium text-ink">{formatBRL(property.rent)}</dd>
                  </div>
                  <div className="flex items-center justify-between text-ink-muted">
                    <dt>Condomínio</dt>
                    <dd className="font-medium text-ink">
                      {property.condoFee > 0 ? formatBRL(property.condoFee) : property.isLive ? 'A confirmar' : formatBRL(0)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-ink-muted">
                    <dt>{property.purpose === 'sale' ? 'IPTU' : 'IPTU mensal'}</dt>
                    <dd className="font-medium text-ink">
                      {property.iptu > 0 ? formatBRL(property.iptu) : property.isLive ? 'A confirmar' : formatBRL(0)}
                    </dd>
                  </div>
                </dl>

                {!showVisitForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowVisitForm(true);
                      setVisitSuccess(false);
                    }}
                    className="mt-5 flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-4 text-sm font-semibold text-white transition-colors"
                  >
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    <span>Agendar visita com a imobiliária</span>
                  </button>
                ) : (
                  <form onSubmit={handleVisitSubmit} className="mt-5 space-y-3 border-t border-line pt-4">
                    <p className="text-sm font-semibold text-ink">
                      Solicitar visita
                    </p>
                    <input
                      type="text"
                      placeholder="Seu nome"
                      value={visitorName}
                      onChange={(e) => setVisitorName(e.target.value)}
                      className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                    <input
                      type="tel"
                      placeholder="WhatsApp ou telefone"
                      value={visitorPhone}
                      onChange={(e) => setVisitorPhone(e.target.value)}
                      className="w-full h-11 rounded-xl border border-line-strong px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      {(['Manhã', 'Tarde', 'Sábado'] as const).map((period) => (
                        <button
                          key={period}
                          type="button"
                          onClick={() => setPreferredPeriod(period)}
                          className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                            preferredPeriod === period
                              ? 'bg-accent text-white'
                              : 'bg-canvas text-ink-muted hover:text-ink'
                          }`}
                        >
                          {period}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Mensagem opcional (ex.: melhor dia da semana)"
                      value={visitMessage}
                      onChange={(e) => setVisitMessage(e.target.value)}
                      className="w-full rounded-xl border border-line-strong px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 resize-none"
                    />
                    {visitError && (
                      <p className="text-xs font-medium text-red-700">{visitError}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowVisitForm(false)}
                        className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:bg-canvas"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="flex-1 min-h-[44px] rounded-xl bg-accent hover:bg-accent-hover text-sm font-semibold text-white transition-colors"
                      >
                        Confirmar pedido
                      </button>
                    </div>
                  </form>
                )}

                {visitSuccess && (
                  <div className="mt-4 rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent">
                    Pedido registrado neste aparelho para <strong>{agency.name}</strong>. Você também pode ligar diretamente no {agency.phone}.
                  </div>
                )}

                {!visitSuccess && propertyVisits.length > 0 && (
                  <p className="mt-3 text-xs text-ink-muted">
                    Você já solicitou {propertyVisits.length}{' '}
                    {propertyVisits.length === 1 ? 'visita' : 'visitas'} para este imóvel neste aparelho.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-line bg-canvas p-5 space-y-3">
                <div>
                  <p className="text-xs text-ink-subtle">Contato direto da imobiliária</p>
                  <h3 className="mt-1 font-display text-base font-semibold text-ink">
                    {property.agencyNameOverride || agency.name}
                  </h3>
                  {(agencyRating && agencyRating.count > 0) || onOpenAgencyRating ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      {agencyRating && agencyRating.count > 0 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-ink">
                          <Star
                            className="h-3.5 w-3.5 fill-star-fill text-star-fill shrink-0"
                            aria-hidden="true"
                          />
                          <span>{formatRating(agencyRating.average)}</span>
                          <span className="font-normal text-ink-subtle">
                            · {agencyRating.count}{' '}
                            {agencyRating.count === 1 ? 'avaliação' : 'avaliações'}
                          </span>
                        </span>
                      ) : (
                        <span className="text-ink-subtle">Sem avaliações ainda</span>
                      )}
                      {onOpenAgencyRating && (
                        <button
                          type="button"
                          onClick={() => onOpenAgencyRating('rate')}
                          className="font-semibold text-accent hover:underline cursor-pointer"
                        >
                          {agencyRating?.userRating ? 'Alterar nota' : 'Dar estrelas'}
                        </button>
                      )}
                    </div>
                  ) : null}
                  {!property.agencyNameOverride && (
                    <>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {agency.creci} · {agency.responseTime}
                      </p>

                      {(isResponding || badges.length > 0) && (
                        <div className="mt-2.5 space-y-2">
                          {isResponding && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2 py-1 text-[11px] font-semibold text-accent">
                              <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>Reputação em crescimento</span>
                            </span>
                          )}
                          <AgencyBadgeChips badges={badges} compact />
                        </div>
                      )}

                      <div className="mt-3 space-y-2">
                        {displayPhone && (
                          <p className="flex items-center gap-2 text-base font-semibold text-ink tabular-nums">
                            <Phone className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                            <span>{displayPhone}</span>
                          </p>
                        )}
                        {agency.email && (
                          <a
                            href={`mailto:${agency.email}`}
                            className="flex items-center gap-2 text-sm text-ink-muted hover:text-accent truncate"
                          >
                            <Mail className="h-4 w-4 text-ink-subtle shrink-0" aria-hidden="true" />
                            <span className="truncate">{agency.email}</span>
                          </a>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {!property.agencyNameOverride && (telHref || whatsappHref) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-3 text-sm font-semibold text-white transition-colors"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                    {telHref && (
                      <a
                        href={telHref}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface hover:bg-white px-3 text-sm font-semibold text-ink transition-colors"
                      >
                        <Phone className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                        <span>Ligar agora</span>
                      </a>
                    )}
                  </div>
                )}

                {property.sourceUrl && isSafeHttpUrl(property.sourceUrl) && (
                  <a
                    href={property.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface hover:bg-white px-4 text-sm font-semibold text-ink transition-colors"
                  >
                    <ExternalLink className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>Ver publicação original</span>
                  </a>
                )}

                {!property.agencyNameOverride && (
                  <div className="pt-2 border-t border-line/80 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByAgency(agency.id);
                        onClose();
                      }}
                      className="block min-h-[36px] text-sm font-semibold text-accent hover:underline"
                    >
                      Ver outros imóveis desta imobiliária
                    </button>
                    {!agency.isPartner && (
                      <button
                        type="button"
                        onClick={() => onOpenReputationGate(agency, 'edit', null)}
                        className="inline-flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface hover:bg-white px-3 text-xs font-semibold text-ink transition-colors active:scale-[0.98]"
                      >
                        <Lock className="h-3.5 w-3.5 text-star shrink-0" aria-hidden="true" />
                        <span>
                          {isAgencyClaimed
                            ? 'Ver status da reivindicação'
                            : 'É desta imobiliária? Controlar perfil'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
