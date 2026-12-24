import { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  MessageSquareReply,
  PencilLine,
  Pin,
  ShieldAlert,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Agency,
  AgencyClaimRequest,
  ReputationGateIntent,
  ResidentReview,
} from '../types/rental';
import { useAnimatedMount } from '../hooks/useAnimatedMount';
import { formatRating } from '../utils/storage';

interface ReputationGateModalProps {
  isOpen: boolean;
  agency: Agency | null;
  review?: ResidentReview | null;
  intent: ReputationGateIntent;
  propertyCount: number;
  reviewCount: number;
  avgRating: number;
  hasExistingClaim: boolean;
  onSubmitClaim: (claim: Omit<AgencyClaimRequest, 'id' | 'createdAt'>) => void;
  onClose: () => void;
}

const INTENT_COPY: Record<
  ReputationGateIntent,
  { badge: string; title: string; subtitle: string }
> = {
  reply: {
    badge: 'Direito de resposta bloqueado',
    title: 'Responda moradores publicamente e proteja sua reputação',
    subtitle:
      'Avaliações ficam abertas para quem pesquisa imóveis. Somente imobiliárias assinantes podem publicar respostas oficiais.',
  },
  pin: {
    badge: 'Destaque de elogio bloqueado',
    title: 'Fixe os melhores relatos no topo dos seus anúncios',
    subtitle:
      'Transforme boas avaliações de moradores em prova social permanente na primeira dobra do imóvel.',
  },
  edit: {
    badge: 'Gestão do perfil bloqueada',
    title: 'Controle fotos, valores e informações dos seus imóveis',
    subtitle:
      'Evite dados desatualizados e assuma o controle direto da apresentação da sua marca no Vizin.',
  },
  claim: {
    badge: 'Perfil não reivindicado',
    title: 'Assuma o controle da reputação da sua imobiliária',
    subtitle:
      'Seus anúncios já recebem visitas no Vizin. Ative o perfil oficial para responder avaliações e destacar elogios.',
  },
};

export function ReputationGateModal({
  isOpen,
  agency,
  review,
  intent,
  propertyCount,
  reviewCount,
  avgRating,
  hasExistingClaim,
  onSubmitClaim,
  onClose,
}: ReputationGateModalProps) {
  const { shouldRender, isClosing } = useAnimatedMount(isOpen, 200);
  const [contactName, setContactName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!shouldRender || !agency) return null;

  const copy = INTENT_COPY[intent];
  const showConfirmation = submitted || hasExistingClaim;

  const handleClose = () => {
    setError('');
    setSubmitted(false);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactInfo.trim()) {
      setError('Informe o nome do responsável e um WhatsApp ou e-mail comercial.');
      return;
    }
    setError('');
    onSubmitClaim({
      agencyId: agency.id,
      agencyName: agency.name,
      contactName: contactName.trim(),
      contactInfo: contactInfo.trim(),
      intent,
    });
    setContactName('');
    setContactInfo('');
    setSubmitted(true);
  };

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] ${
        isClosing ? 'fade-exit' : 'fade-enter'
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reputation-gate-title"
    >
      <div
        className={`flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-2xl border border-line bg-surface shadow-2xl overflow-hidden ${
          isClosing ? 'sheet-exit' : 'sheet-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        </div>

        <div className="relative bg-ink px-6 py-6 text-white shrink-0">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar"
            className="absolute top-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-full text-white/75 hover:bg-white/15 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7]/15 border border-[#fbbf24]/30 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#fcd34d]">
            <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{copy.badge}</span>
          </div>

          <h2
            id="reputation-gate-title"
            className="mt-3 font-display text-xl sm:text-2xl font-bold leading-tight text-balance pr-6"
          >
            {copy.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/80">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Agency Snapshot */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/70 px-4 py-3">
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-ink truncate">
                {agency.name}
              </p>
              <p className="text-xs text-ink-muted tabular-nums">
                {propertyCount} {propertyCount === 1 ? 'imóvel listado' : 'imóveis listados'} ·{' '}
                {reviewCount} {reviewCount === 1 ? 'avaliação aberta' : 'avaliações abertas'}
              </p>
            </div>
            {reviewCount > 0 ? (
              <div className="flex items-center gap-1 shrink-0 rounded-lg bg-surface border border-line px-2.5 py-1.5 text-sm font-bold text-ink tabular-nums">
                <Star className="h-3.5 w-3.5 fill-star-fill text-star-fill" aria-hidden="true" />
                <span>{formatRating(avgRating)}</span>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 shrink-0 rounded-lg bg-[#fef3c7] px-2.5 py-1 text-[11px] font-semibold text-star">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Não verificado
              </span>
            )}
          </div>

          {/* Highlighted review snippet when opened from a review */}
          {review && (
            <div className="rounded-xl border border-line-strong bg-white/70 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">{review.authorName}</span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink tabular-nums">
                  <Star className="h-3 w-3 fill-star-fill text-star-fill" aria-hidden="true" />
                  {review.rating},0
                </span>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted line-clamp-3">
                “{review.comment}”
              </p>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-star pt-1 border-t border-line/70">
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Sem resposta oficial publicada por {agency.name}</span>
              </p>
            </div>
          )}

          {/* Locked subscription benefits */}
          <ul className="space-y-3">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <MessageSquareReply className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Responder avaliações publicamente
                </p>
                <p className="text-xs text-ink-muted">
                  Mostre agilidade e cuidado com quem morou ou visitou seus imóveis.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fef3c7] text-star">
                <Pin className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Fixar elogios no topo
                </p>
                <p className="text-xs text-ink-muted">
                  Coloque as avaliações 5 estrelas em destaque para converter mais visitas.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Selo “Reputação em crescimento”
                </p>
                <p className="text-xs text-ink-muted">
                  Destaque visual exclusivo nos anúncios e no perfil da imobiliária.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <PencilLine className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Atualizar informações do anúncio
                </p>
                <p className="text-xs text-ink-muted">
                  Corrija valores, taxas e fotos direto no Vizin com selo oficial.
                </p>
              </div>
            </li>
          </ul>

          {/* Claim Form or Confirmation */}
          {showConfirmation ? (
            <div className="rounded-xl border border-accent/25 bg-accent-soft/80 p-4 space-y-2">
              <div className="flex items-center gap-2 text-accent font-semibold text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Reivindicação registrada neste aparelho</span>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">
                O interesse de ativação para <strong>{agency.name}</strong> foi salvo localmente. Em produção, essa solicitação vai direto para a equipe comercial liberar o painel de reputação.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-2 flex w-full min-h-[44px] items-center justify-center rounded-xl bg-ink hover:bg-ink/90 text-sm font-semibold text-white transition-colors"
              >
                Voltar para o imóvel
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 border-t border-line pt-4">
              <div>
                <p className="text-sm font-semibold text-ink">
                  É responsável pela {agency.name}?
                </p>
                <p className="text-xs text-ink-muted">
                  Ative o direito de resposta e assuma o controle do perfil.
                </p>
              </div>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Seu nome e cargo (ex.: João · Diretor)"
                className="w-full h-11 rounded-xl border border-line-strong bg-white/80 px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="WhatsApp ou e-mail comercial"
                className="w-full h-11 rounded-xl border border-line-strong bg-white/80 px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {error && (
                <p className="text-xs font-medium text-red-700" role="alert">
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover active:scale-[0.99] px-4 text-sm font-semibold text-white transition-all"
              >
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Ativar direito de resposta</span>
              </button>
              <p className="text-center text-[11px] text-ink-subtle">
                Moradores continuam avaliando gratuitamente.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
