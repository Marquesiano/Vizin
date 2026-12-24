import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const USER_AGENT =
  'Mozilla/5.0 (compatible; VizinImoveis/1.0; +https://vizin.local)';

const ALLOWED_PAGE_HOSTS = new Set([
  'bravanorteimoveis.com.br',
  'www.bravanorteimoveis.com.br',
  'tradicaoimobiliaria.com.br',
  'www.tradicaoimobiliaria.com.br',
  'vivaimoveisitajai.com.br',
  'www.vivaimoveisitajai.com.br',
  'imobiliariasuprema.com.br',
  'www.imobiliariasuprema.com.br',
  'bemimoveis.com',
  'www.bemimoveis.com',
  'guilhermeimoveis.com.br',
  'www.guilhermeimoveis.com.br',
  'marcomimoveis.com.br',
  'www.marcomimoveis.com.br',
  'siframar.com.br',
  'www.siframar.com.br',
  'chfimoveis.com.br',
  'www.chfimoveis.com.br',
  'tomioimoveis.com.br',
  'www.tomioimoveis.com.br',
  'gilmaracunhacorretora.com.br',
  'www.gilmaracunhacorretora.com.br',
  'aliancaimobiliaria.net',
  'www.aliancaimobiliaria.net',
]);

const ALLOWED_IMAGE_HOSTS = new Set([
  'img.apresenta.me',
  'img.kenlo.io',
  'cdn.sanity.io',
  'd78txhfo8gp8r.cloudfront.net',
  'cdn3.praedium.com.br',
]);

const CACHE_TTL_MS = 15 * 60 * 1000;
const MIN_REFRESH_GAP_MS = 45 * 1000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_LISTINGS_PER_AGENCY = 22;
const MAX_PHOTOS_PER_LISTING = 10;

interface RawPhoto {
  url: string;
  caption?: string;
}

interface LiveAgency {
  id: string;
  name: string;
  creci: string;
  neighborhoods: string[];
  phone: string;
  whatsapp?: string;
  email: string;
  address: string;
  responseTime: string;
  description: string;
  websiteUrl: string;
}

interface LiveProperty {
  id: string;
  agencyId: string;
  title: string;
  type: 'Apartamento' | 'Casa' | 'Studio' | 'Kitnet' | 'Cobertura';
  neighborhood: string;
  city: string;
  streetHint: string;
  rent: number;
  condoFee: number;
  iptu: number;
  areaSqm: number;
  bedrooms: number;
  bathrooms: number;
  parkingSpots: number;
  furnished: boolean;
  petFriendly: boolean;
  imageUrl: string;
  imageAlt: string;
  images: RawPhoto[];
  sourceUrl: string;
  sourceLabel: string;
  contactPhone?: string;
  whatsappUrl?: string;
  isLive: boolean;
  purpose: 'rent' | 'sale';
  description: string;
  highlights: string[];
  availableSince: string;
  lat: number;
  lng: number;
}

const LIVE_AGENCIES: LiveAgency[] = [
  {
    id: 'brava-norte',
    name: 'Brava Norte Imóveis',
    creci: 'CRECI SC 7429',
    neighborhoods: ['Praia Brava', 'Fazenda', 'Vila Operária', 'São Vicente', 'São João'],
    phone: '(47) 3021-3354',
    whatsapp: '5547984048857',
    email: 'administrativo@bravanorteimoveis.com.br',
    address: 'Rua Hildebrando Jorge Silva, 243 · Praia Brava, Itajaí',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Imobiliária em Itajaí com locação residencial na Praia Brava, Fazenda, Vila Operária, Centro e bairros vizinhos.',
    websiteUrl: 'https://bravanorteimoveis.com.br/imoveis/aluguel/itajai',
  },
  {
    id: 'tradicao',
    name: 'Imobiliária Tradição',
    creci: 'CRECI 1528J',
    neighborhoods: ['Fazenda', 'Centro', 'Dom Bosco', 'São Vicente', 'Carvalho'],
    phone: '(47) 3348-6315',
    whatsapp: '5547999570008',
    email: 'contato@tradicaoimobiliaria.com.br',
    address: 'Itajaí, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Catálogo público de imóveis para alugar em Itajaí, com apartamentos e casas no Centro, Fazenda e região.',
    websiteUrl: 'https://www.tradicaoimobiliaria.com.br/imoveis/para-alugar/itajai',
  },
  {
    id: 'viva-imoveis',
    name: 'Viva Imóveis Itajaí',
    creci: 'CRECI 3140-J',
    neighborhoods: ['Espinheiros', 'Cordeiros', 'Santa Regina', 'Centro', 'Fazenda'],
    phone: '(47) 3246-0606',
    whatsapp: '5547988299120',
    email: 'comercial@vivaimovel.com.br',
    address: 'Itajaí, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Especializada em locação residencial em Itajaí, com apartamentos, kitnets, lofts e casas em diversos bairros.',
    websiteUrl: 'https://www.vivaimoveisitajai.com.br/imoveis/para-alugar/itajai',
  },
  {
    id: 'suprema',
    name: 'Imobiliária Suprema',
    creci: 'CRECI 2751J',
    neighborhoods: ['Fazenda', 'Centro', 'Ressacada', 'São João', 'São Judas'],
    phone: '(47) 3349-6600',
    whatsapp: '5547999228838',
    email: 'contato@imobiliariasuprema.com.br',
    address: 'Itajaí, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Locação anual em Itajaí com apartamentos, casas e quitinetes nos principais bairros e perto da UNIVALI.',
    websiteUrl: 'https://imobiliariasuprema.com.br/imoveis/aluguel-anual/apartamento',
  },
  {
    id: 'bem-imoveis',
    name: 'Bem Imóveis',
    creci: 'CRECI 4800J',
    neighborhoods: ['Itajaí', 'Balneário Camboriú', 'Camboriú', 'Navegantes', 'Ilhota'],
    phone: '(47) 3046-0111',
    whatsapp: '554730460111',
    email: 'secretaria@bemimoveis.com',
    address: 'Itajaí, SC · Atende BC, Camboriú, Navegantes e Ilhota',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Administração e locação anual em Itajaí, Navegantes, Balneário Camboriú, Camboriú e Ilhota.',
    websiteUrl: 'https://bemimoveis.com/imoveis/alugar/apartamento/itajai',
  },
  {
    id: 'guilherme-bc',
    name: 'Guilherme Ramalho Imóveis',
    creci: 'CRECI 31217',
    neighborhoods: ['Pioneiros', 'Centro', 'Barra Sul', 'Nações', 'Ariribá'],
    phone: '(47) 3056-9800',
    whatsapp: '5547992042821',
    email: 'contato@guilhermeimoveis.com.br',
    address: 'Balneário Camboriú, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Imobiliária tradicional em Balneário Camboriú com apartamentos e studios para locação anual e estudantil.',
    websiteUrl: 'https://guilhermeimoveis.com.br/imoveis/aluguel/apartamento+cobertura+flat-loft-estudio+kitnet',
  },
  {
    id: 'marcom-bc',
    name: 'Marcom Imóveis',
    creci: 'CRECI 10660-J',
    neighborhoods: ['Balneário Camboriú', 'Camboriú', 'Centro', 'Santa Regina'],
    phone: '(47) 99915-7574',
    whatsapp: '5547999157574',
    email: 'contato@marcomimoveis.com.br',
    address: 'Balneário Camboriú e Camboriú, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Locação residencial em Balneário Camboriú e Camboriú, com opções amplas e atendimento rápido via WhatsApp.',
    websiteUrl: 'https://www.marcomimoveis.com.br/imoveis/para-alugar/balneario-camboriu',
  },
  {
    id: 'siframar-itapema',
    name: 'Imobiliária Siframar',
    creci: 'CRECI 6254',
    neighborhoods: ['Meia Praia', 'Centro', 'Morretes', 'Tabuleiro'],
    phone: '(47) 3267-0011',
    email: 'contato@siframar.com.br',
    address: 'Itapema, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Referência em locação anual em Itapema, com foco em Meia Praia, Centro, Morretes e região.',
    websiteUrl: 'https://siframar.com.br/imoveis/aluguel-anual/apartamento',
  },
  {
    id: 'chf-brusque',
    name: 'CHF Imóveis',
    creci: 'CRECI 3930-J',
    neighborhoods: ['Centro', 'Santa Terezinha', 'Azambuja', 'Águas Claras', 'São Luiz'],
    phone: '(47) 3351-3922',
    email: 'chfimoveis@gmail.com',
    address: 'Brusque, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Locação anual de apartamentos e casas em Brusque e cidades vizinhas do Vale do Itajaí.',
    websiteUrl: 'https://chfimoveis.com.br/imoveis/aluguel-anual/apartamento',
  },
  {
    id: 'tomio-gaspar',
    name: 'Tomio Imóveis',
    creci: 'Imobiliária em Gaspar',
    neighborhoods: ['Centro', 'Sete de Setembro', 'Coloninha', 'Margem Esquerda'],
    phone: '(47) 3332-2686',
    whatsapp: '5547996870373',
    email: 'contato@tomioimoveis.com.br',
    address: 'Gaspar, SC',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Imóveis para alugar em Gaspar e arredores, incluindo apartamentos, kitnets e casas residenciais.',
    websiteUrl: 'https://tomioimoveis.com.br/imoveis/aluguel',
  },
  {
    id: 'gilmara-ilhota',
    name: 'Gilmara Cunha Imóveis',
    creci: 'Corretora em Ilhota',
    neighborhoods: ['Centro', 'Boa Vista', 'Pocinho', 'Ilhotinha', 'Barra de Luiz Alves'],
    phone: '(47) 99958-6757',
    whatsapp: '5547999586757',
    email: '',
    address: 'Ilhota, SC',
    responseTime: 'Atendimento direto via WhatsApp',
    description:
      'Casas, apartamentos e lofts para locação em Ilhota e região, com atendimento direto pelo WhatsApp.',
    websiteUrl: 'https://www.gilmaracunhacorretora.com.br/casa/para-alugar/ilhota-sc',
  },
  {
    id: 'alianca-navegantes',
    name: 'Aliança Imobiliária',
    creci: 'CRECI 2651-J',
    neighborhoods: ['Centro', 'Gravatá', 'Meia Praia', 'São Domingos', 'São Pedro', 'Machados'],
    phone: '(47) 3342-1510',
    whatsapp: '554733421510',
    email: 'contato@aliancaimobiliaria.net',
    address: 'Av. Prefeito José Juvenal Mafra · Centro, Navegantes',
    responseTime: 'Atendimento direto da imobiliária',
    description:
      'Imobiliária em Navegantes com apartamentos, kitnets, studios e casas para locação anual e venda.',
    websiteUrl: 'https://aliancaimobiliaria.net/imoveis/aluguel/navegantes',
  },
];

const AGENCY_BY_ID = new Map(LIVE_AGENCIES.map((a) => [a.id, a]));

interface GeoEntry {
  match: string;
  label: string;
  city: string;
  lat: number;
  lng: number;
}

const REGIONAL_GEO: GeoEntry[] = [
  // Itajaí
  { match: 'praia brava', label: 'Praia Brava', city: 'Itajaí', lat: -26.9435, lng: -48.6338 },
  { match: 'brava', label: 'Praia Brava', city: 'Itajaí', lat: -26.9435, lng: -48.6338 },
  { match: 'cabecudas', label: 'Cabeçudas', city: 'Itajaí', lat: -26.9248, lng: -48.6326 },
  { match: 'cabeçudas', label: 'Cabeçudas', city: 'Itajaí', lat: -26.9248, lng: -48.6326 },
  { match: 'cabecuda', label: 'Cabeçudas', city: 'Itajaí', lat: -26.9248, lng: -48.6326 },
  { match: 'cabeçuda', label: 'Cabeçudas', city: 'Itajaí', lat: -26.9248, lng: -48.6326 },
  { match: 'atalaia', label: 'Praia de Atalaia', city: 'Itajaí', lat: -26.9154, lng: -48.6311 },
  { match: 'fazenda', label: 'Fazenda', city: 'Itajaí', lat: -26.9182, lng: -48.6505 },
  { match: 'fazendinha', label: 'Fazendinha', city: 'Itajaí', lat: -26.9265, lng: -48.6478 },
  { match: 'vila operaria', label: 'Vila Operária', city: 'Itajaí', lat: -26.9102, lng: -48.6684 },
  { match: 'vila operária', label: 'Vila Operária', city: 'Itajaí', lat: -26.9102, lng: -48.6684 },
  { match: 'ressacada', label: 'Ressacada', city: 'Itajaí', lat: -26.9234, lng: -48.6698 },
  { match: 'dom bosco', label: 'Dom Bosco', city: 'Itajaí', lat: -26.9106, lng: -48.6789 },
  { match: 'sao vicente', label: 'São Vicente', city: 'Itajaí', lat: -26.8998, lng: -48.6935 },
  { match: 'são vicente', label: 'São Vicente', city: 'Itajaí', lat: -26.8998, lng: -48.6935 },
  { match: 'sao joao', label: 'São João', city: 'Itajaí', lat: -26.8981, lng: -48.6781 },
  { match: 'são joão', label: 'São João', city: 'Itajaí', lat: -26.8981, lng: -48.6781 },
  { match: 'sao judas', label: 'São Judas', city: 'Itajaí', lat: -26.9062, lng: -48.6795 },
  { match: 'são judas', label: 'São Judas', city: 'Itajaí', lat: -26.9062, lng: -48.6795 },
  { match: 'carvalho', label: 'Carvalho', city: 'Itajaí', lat: -26.9158, lng: -48.6852 },
  { match: 'santa regina', label: 'Santa Regina', city: 'Itajaí', lat: -26.8925, lng: -48.7238 },
  { match: 'cordeiros', label: 'Cordeiros', city: 'Itajaí', lat: -26.8856, lng: -48.7032 },
  { match: 'barra do rio', label: 'Barra do Rio', city: 'Itajaí', lat: -26.8902, lng: -48.6708 },
  { match: 'cidade nova', label: 'Cidade Nova', city: 'Itajaí', lat: -26.9125, lng: -48.7052 },
  { match: 'itaipava', label: 'Itaipava', city: 'Itajaí', lat: -26.9255, lng: -48.7495 },
  { match: 'espinheiros', label: 'Espinheiros', city: 'Itajaí', lat: -26.8768, lng: -48.7305 },
  { match: 'murta', label: 'Murta', city: 'Itajaí', lat: -26.8762, lng: -48.6982 },
  { match: 'sao roque', label: 'São Roque', city: 'Itajaí', lat: -26.9425, lng: -48.7652 },
  { match: 'são roque', label: 'São Roque', city: 'Itajaí', lat: -26.9425, lng: -48.7652 },
  { match: 'limoeiro', label: 'Limoeiro', city: 'Itajaí', lat: -26.9565, lng: -48.7242 },
  { match: 'canhanduba', label: 'Canhanduba', city: 'Itajaí', lat: -26.9602, lng: -48.6985 },
  { match: 'salseiros', label: 'Salseiros', city: 'Itajaí', lat: -26.8655, lng: -48.7128 },
  { match: 'bambuzal', label: 'Bambuzal', city: 'Itajaí', lat: -26.9065, lng: -48.6752 },
  { match: 'nossa senhora das gracas', label: 'Nossa Senhora das Graças', city: 'Itajaí', lat: -26.9152, lng: -48.6652 },
  { match: 'nossa senhora das graças', label: 'Nossa Senhora das Graças', city: 'Itajaí', lat: -26.9152, lng: -48.6652 },
  { match: 'portal ii', label: 'Portal II', city: 'Itajaí', lat: -26.8772, lng: -48.7165 },
  { match: 'portal 2', label: 'Portal II', city: 'Itajaí', lat: -26.8772, lng: -48.7165 },
  { match: 'sao judas tadeu', label: 'São Judas', city: 'Itajaí', lat: -26.9062, lng: -48.6795 },
  { match: 'são judas tadeu', label: 'São Judas', city: 'Itajaí', lat: -26.9062, lng: -48.6795 },

  // Navegantes
  { match: 'meia praia', label: 'Meia Praia', city: 'Navegantes', lat: -26.8615, lng: -48.6448 },
  { match: 'meia-praia', label: 'Meia Praia', city: 'Navegantes', lat: -26.8615, lng: -48.6448 },
  { match: 'gravata', label: 'Gravatá', city: 'Navegantes', lat: -26.8478, lng: -48.6412 },
  { match: 'gravatá', label: 'Gravatá', city: 'Navegantes', lat: -26.8478, lng: -48.6412 },
  { match: 'sao domingos', label: 'São Domingos', city: 'Navegantes', lat: -26.8812, lng: -48.6462 },
  { match: 'são domingos', label: 'São Domingos', city: 'Navegantes', lat: -26.8812, lng: -48.6462 },
  { match: 'sao pedro', label: 'São Pedro', city: 'Navegantes', lat: -26.8902, lng: -48.6542 },
  { match: 'são pedro', label: 'São Pedro', city: 'Navegantes', lat: -26.8902, lng: -48.6542 },
  { match: 'machados', label: 'Machados', city: 'Navegantes', lat: -26.8805, lng: -48.6655 },
  { match: 'nossa senhora das gracas', label: 'Nossa Senhora das Graças', city: 'Navegantes', lat: -26.8725, lng: -48.6552 },
  { match: 'nossa senhora das graças', label: 'Nossa Senhora das Graças', city: 'Navegantes', lat: -26.8725, lng: -48.6552 },
  { match: 'sao paulo', label: 'São Paulo', city: 'Navegantes', lat: -26.8705, lng: -48.6625 },
  { match: 'são paulo', label: 'São Paulo', city: 'Navegantes', lat: -26.8705, lng: -48.6625 },
  { match: 'volta grande', label: 'Volta Grande', city: 'Navegantes', lat: -26.8768, lng: -48.6852 },
  { match: 'pedreiras', label: 'Pedreiras', city: 'Navegantes', lat: -26.8548, lng: -48.6885 },
  { match: 'escalada', label: 'Escalada', city: 'Navegantes', lat: -26.8685, lng: -48.6752 },
  { match: 'porto das balsas', label: 'Porto das Balsas', city: 'Navegantes', lat: -26.8925, lng: -48.6685 },

  // Balneário Camboriú
  { match: 'praia dos amores', label: 'Praia dos Amores', city: 'Balneário Camboriú', lat: -26.9562, lng: -48.6345 },
  { match: 'praia das taquaras', label: 'Taquaras', city: 'Balneário Camboriú', lat: -27.0112, lng: -48.5902 },
  { match: 'taquaras', label: 'Taquaras', city: 'Balneário Camboriú', lat: -27.0112, lng: -48.5902 },
  { match: 'laranjeiras', label: 'Laranjeiras', city: 'Balneário Camboriú', lat: -26.9992, lng: -48.5928 },
  { match: 'pioneiros', label: 'Pioneiros', city: 'Balneário Camboriú', lat: -26.9708, lng: -48.6368 },
  { match: 'barra sul', label: 'Barra Sul', city: 'Balneário Camboriú', lat: -27.0052, lng: -48.6225 },
  { match: 'aririba', label: 'Ariribá', city: 'Balneário Camboriú', lat: -26.9612, lng: -48.6401 },
  { match: 'ariribá', label: 'Ariribá', city: 'Balneário Camboriú', lat: -26.9612, lng: -48.6401 },
  { match: 'nacoes', label: 'Nações', city: 'Balneário Camboriú', lat: -26.9822, lng: -48.6442 },
  { match: 'nações', label: 'Nações', city: 'Balneário Camboriú', lat: -26.9822, lng: -48.6442 },
  { match: 'estados', label: 'Estados', city: 'Balneário Camboriú', lat: -26.9896, lng: -48.6416 },
  { match: 'municipios', label: 'Municípios', city: 'Balneário Camboriú', lat: -26.9985, lng: -48.6425 },
  { match: 'municípios', label: 'Municípios', city: 'Balneário Camboriú', lat: -26.9985, lng: -48.6425 },
  { match: 'nova esperanca', label: 'Nova Esperança', city: 'Balneário Camboriú', lat: -27.0092, lng: -48.6345 },
  { match: 'nova esperança', label: 'Nova Esperança', city: 'Balneário Camboriú', lat: -27.0092, lng: -48.6345 },
  { match: 'sao francisco de assis', label: 'São Francisco de Assis', city: 'Balneário Camboriú', lat: -27.0185, lng: -48.6328 },
  { match: 'são francisco de assis', label: 'São Francisco de Assis', city: 'Balneário Camboriú', lat: -27.0185, lng: -48.6328 },
  { match: 'vila real', label: 'Vila Real', city: 'Balneário Camboriú', lat: -27.0018, lng: -48.6485 },
  { match: 'jardim iate clube', label: 'Jardim Iate Clube', city: 'Balneário Camboriú', lat: -27.0082, lng: -48.6175 },
  { match: 'iate clube', label: 'Jardim Iate Clube', city: 'Balneário Camboriú', lat: -27.0082, lng: -48.6175 },
  { match: 'quadra mar', label: 'Centro', city: 'Balneário Camboriú', lat: -26.9906, lng: -48.6325 },
  { match: 'frente mar', label: 'Centro', city: 'Balneário Camboriú', lat: -26.9906, lng: -48.6305 },

  // Camboriú
  { match: 'monte alegre', label: 'Monte Alegre', city: 'Camboriú', lat: -27.0124, lng: -48.6651 },
  { match: 'tabuleiro', label: 'Tabuleiro', city: 'Camboriú', lat: -27.0175, lng: -48.6489 },
  { match: 'areias', label: 'Areias', city: 'Camboriú', lat: -27.0155, lng: -48.6625 },
  { match: 'santa regina', label: 'Santa Regina', city: 'Camboriú', lat: -27.0205, lng: -48.6725 },
  { match: 'sta regina', label: 'Santa Regina', city: 'Camboriú', lat: -27.0205, lng: -48.6725 },
  { match: 'lidia duarte', label: 'Lídia Duarte', city: 'Camboriú', lat: -27.0072, lng: -48.6562 },
  { match: 'lídia duarte', label: 'Lídia Duarte', city: 'Camboriú', lat: -27.0072, lng: -48.6562 },
  { match: 'sao francisco de assis', label: 'São Francisco de Assis', city: 'Camboriú', lat: -27.0195, lng: -48.6412 },
  { match: 'são francisco de assis', label: 'São Francisco de Assis', city: 'Camboriú', lat: -27.0195, lng: -48.6412 },
  { match: 'rio pequeno', label: 'Rio Pequeno', city: 'Camboriú', lat: -27.0398, lng: -48.6412 },
  { match: 'cedros', label: 'Cedro', city: 'Camboriú', lat: -27.0321, lng: -48.6592 },
  { match: 'cedro', label: 'Cedro', city: 'Camboriú', lat: -27.0321, lng: -48.6592 },

  // Itapema
  { match: 'meia praia', label: 'Meia Praia', city: 'Itapema', lat: -27.1292, lng: -48.6001 },
  { match: 'morretes', label: 'Morretes', city: 'Itapema', lat: -27.1165, lng: -48.6138 },
  { match: 'varzea', label: 'Várzea', city: 'Itapema', lat: -27.0938, lng: -48.6225 },
  { match: 'várzea', label: 'Várzea', city: 'Itapema', lat: -27.0938, lng: -48.6225 },
  { match: 'castelo branco', label: 'Castelo Branco', city: 'Itapema', lat: -27.0842, lng: -48.6178 },
  { match: 'alto sao bento', label: 'Alto São Bento', city: 'Itapema', lat: -27.0975, lng: -48.6252 },
  { match: 'alto são bento', label: 'Alto São Bento', city: 'Itapema', lat: -27.0975, lng: -48.6252 },
  { match: 'andorinha', label: 'Andorinha', city: 'Itapema', lat: -27.1052, lng: -48.6164 },
  { match: 'ilhotas', label: 'Ilhota', city: 'Itapema', lat: -27.0685, lng: -48.5998 },

  // Bombinhas
  { match: 'quatro ilhas', label: 'Quatro Ilhas', city: 'Bombinhas', lat: -27.1492, lng: -48.4812 },
  { match: 'canto grande', label: 'Canto Grande', city: 'Bombinhas', lat: -27.1912, lng: -48.5042 },
  { match: 'praia do ribeiro', label: 'Praia do Ribeiro', city: 'Bombinhas', lat: -27.1365, lng: -48.4962 },
  { match: 'bombas', label: 'Bombas', city: 'Bombinhas', lat: -27.1342, lng: -48.5112 },
  { match: 'mariscal', label: 'Mariscal', city: 'Bombinhas', lat: -27.1632, lng: -48.4982 },

  // Brusque
  { match: 'santa terezinha', label: 'Santa Terezinha', city: 'Brusque', lat: -27.0942, lng: -48.9261 },
  { match: 'souza cruz', label: 'Souza Cruz', city: 'Brusque', lat: -27.1042, lng: -48.9205 },
  { match: 'guarani', label: 'Guarani', city: 'Brusque', lat: -27.0908, lng: -48.9325 },
  { match: 'azambuja', label: 'Azambuja', city: 'Brusque', lat: -27.1155, lng: -48.9125 },
  { match: 'aguas claras', label: 'Águas Claras', city: 'Brusque', lat: -27.1098, lng: -48.8855 },
  { match: 'águas claras', label: 'Águas Claras', city: 'Brusque', lat: -27.1098, lng: -48.8855 },
  { match: 'sao luiz', label: 'São Luiz', city: 'Brusque', lat: -27.0882, lng: -48.9022 },
  { match: 'são luiz', label: 'São Luiz', city: 'Brusque', lat: -27.0882, lng: -48.9022 },
  { match: 'sao pedro', label: 'São Pedro', city: 'Brusque', lat: -27.0785, lng: -48.9168 },
  { match: 'são pedro', label: 'São Pedro', city: 'Brusque', lat: -27.0785, lng: -48.9168 },
  { match: 'dom joaquim', label: 'Dom Joaquim', city: 'Brusque', lat: -27.1232, lng: -48.9268 },
  { match: 'limeira baixa', label: 'Limeira Baixa', city: 'Brusque', lat: -27.0895, lng: -48.8752 },
  { match: 'limeira', label: 'Limeira', city: 'Brusque', lat: -27.0842, lng: -48.8675 },
  { match: 'maluche', label: 'Maluche', city: 'Brusque', lat: -27.1012, lng: -48.9112 },
  { match: 'primeiro de maio', label: 'Primeiro de Maio', city: 'Brusque', lat: -27.1035, lng: -48.8982 },
  { match: 'guabiruba', label: 'Guabiruba', city: 'Brusque', lat: -27.0852, lng: -48.9795 },

  // Gaspar
  { match: 'sete de setembro', label: 'Sete de Setembro', city: 'Gaspar', lat: -26.9278, lng: -48.9692 },
  { match: 'coloninha', label: 'Coloninha', city: 'Gaspar', lat: -26.9422, lng: -48.9585 },
  { match: 'belchior', label: 'Belchior', city: 'Gaspar', lat: -26.8902, lng: -49.0005 },
  { match: 'margem esquerda', label: 'Margem Esquerda', city: 'Gaspar', lat: -26.9125, lng: -48.9388 },
  { match: 'gaspar mirim', label: 'Gaspar Mirim', city: 'Gaspar', lat: -26.9522, lng: -48.9325 },
  { match: 'figueira', label: 'Figueira', city: 'Gaspar', lat: -26.9195, lng: -48.9265 },
  { match: 'bela vista', label: 'Bela Vista', city: 'Gaspar', lat: -26.9065, lng: -48.9592 },
  { match: 'gaspar grande', label: 'Gaspar Grande', city: 'Gaspar', lat: -26.9505, lng: -48.9182 },
  { match: 'santa terezinha', label: 'Santa Terezinha', city: 'Gaspar', lat: -26.9355, lng: -48.9722 },

  // Balneário Piçarras
  { match: 'itacolomi', label: 'Itacolomi', city: 'Balneário Piçarras', lat: -26.7428, lng: -48.6805 },

  // Ilhota
  { match: 'barra de luiz alves', label: 'Barra de Luiz Alves', city: 'Ilhota', lat: -26.8548, lng: -48.8122 },
  { match: 'luis alvez', label: 'Barra de Luiz Alves', city: 'Ilhota', lat: -26.8548, lng: -48.8122 },
  { match: 'luiz alves', label: 'Barra de Luiz Alves', city: 'Ilhota', lat: -26.8548, lng: -48.8122 },
  { match: 'boa vista', label: 'Boa Vista', city: 'Ilhota', lat: -26.9052, lng: -48.8421 },
  { match: 'pocinho', label: 'Pocinho', city: 'Ilhota', lat: -26.9112, lng: -48.8035 },
  { match: 'ilhotinha', label: 'Ilhotinha', city: 'Ilhota', lat: -26.8855, lng: -48.8125 },
  { match: 'poco grande', label: 'Poço Grande', city: 'Ilhota', lat: -26.8925, lng: -48.8655 },
  { match: 'poço grande', label: 'Poço Grande', city: 'Ilhota', lat: -26.8925, lng: -48.8655 },
  { match: 'missoes', label: 'Missões', city: 'Ilhota', lat: -26.9012, lng: -48.8315 },
  { match: 'missões', label: 'Missões', city: 'Ilhota', lat: -26.9012, lng: -48.8315 },
];

const SORTED_REGIONAL_GEO = [...REGIONAL_GEO].sort((a, b) => b.match.length - a.match.length);

const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  'Itajaí': { lat: -26.9078, lng: -48.6619 },
  'Balneário Camboriú': { lat: -26.9906, lng: -48.6348 },
  'Camboriú': { lat: -27.0253, lng: -48.6544 },
  'Itapema': { lat: -27.0906, lng: -48.6161 },
  'Gaspar': { lat: -26.9314, lng: -48.9589 },
  'Brusque': { lat: -27.0977, lng: -48.9107 },
  'Ilhota': { lat: -26.8986, lng: -48.8267 },
  'Navegantes': { lat: -26.8989, lng: -48.6542 },
  'Porto Belo': { lat: -27.1578, lng: -48.5531 },
  'Bombinhas': { lat: -27.1408, lng: -48.5015 },
  'Balneário Piçarras': { lat: -26.7629, lng: -48.6728 },
};

function isAllowedUrl(rawUrl: string, allowlist: Set<string>): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!allowlist.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

function toProxiedImageUrl(rawUrl: string): string {
  const safe = isAllowedUrl(rawUrl, ALLOWED_IMAGE_HOSTS);
  if (!safe) return '';
  return `/api/image-proxy?url=${encodeURIComponent(safe.toString())}`;
}

function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
}

function formatTitleCase(raw: string): string {
  if (!raw) return raw;
  const upperRatio =
    raw.replace(/[^A-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇ]/g, '').length /
    Math.max(1, raw.replace(/[^A-Za-zÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇáàâãéèêíïóôõöúç]/g, '').length);
  if (upperRatio < 0.7) return raw;
  const lowered = raw.toLowerCase();
  const smallWords = new Set(['de', 'da', 'do', 'das', 'dos', 'no', 'na', 'nos', 'nas', 'em', 'e', 'com', 'para', 'por']);
  return lowered
    .split(' ')
    .map((word, idx) =>
      idx > 0 && smallWords.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

function inferType(text: string): 'Apartamento' | 'Casa' | 'Studio' | 'Kitnet' | 'Cobertura' {
  const lower = text.toLowerCase();
  if (lower.includes('cobertura') || lower.includes('penthouse')) return 'Cobertura';
  if (lower.includes('kitnet') || lower.includes('quitinete')) return 'Kitnet';
  if (
    lower.includes('studio') ||
    lower.includes('loft') ||
    lower.includes('flat')
  ) {
    return 'Studio';
  }
  if (lower.includes('casa') || lower.includes('sobrado') || lower.includes('geminad')) return 'Casa';
  return 'Apartamento';
}

function inferCityFromText(text: string, fallbackCity: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('balneário camboriú') || lower.includes('balneario camboriu') || lower.includes('balneario-camboriu')) {
    return 'Balneário Camboriú';
  }
  if (lower.includes('balneário piçarras') || lower.includes('balneario picarras') || lower.includes('piçarras') || lower.includes('picarras')) {
    return 'Balneário Piçarras';
  }
  if (lower.includes('bombinhas')) return 'Bombinhas';
  if (lower.includes('camboriú') || lower.includes('camboriu')) return 'Camboriú';
  if (lower.includes('itapema')) return 'Itapema';
  if (lower.includes('brusque')) return 'Brusque';
  if (lower.includes('gaspar')) return 'Gaspar';
  if (lower.includes('ilhota')) return 'Ilhota';
  if (lower.includes('navegantes')) return 'Navegantes';
  if (lower.includes('porto belo')) return 'Porto Belo';
  if (lower.includes('itajaí') || lower.includes('itajai')) return 'Itajaí';
  return fallbackCity;
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholeTerm(text: string, term: string): boolean {
  const pattern = new RegExp(`(^|[^a-zà-öø-ÿ0-9])${escapeRegExp(term)}([^a-zà-öø-ÿ0-9]|$)`, 'i');
  return pattern.test(text);
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isLowPrecisionCoord(val: number): boolean {
  return Math.abs(val * 100 - Math.round(val * 100)) < 1e-6;
}

function jitteredNeighborhoodCoord(
  baseLat: number,
  baseLng: number,
  idx: number,
  seed: string,
): { lat: number; lng: number } {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const n = Math.abs(hash + idx * 17);
  const angle = ((n % 360) * Math.PI) / 180;
  const ring = 0.00025 + ((n % 7) / 6) * 0.00095;
  return {
    lat: baseLat + Math.sin(angle) * ring,
    lng: baseLng + Math.cos(angle) * ring * 1.08,
  };
}

function resolvePropertyCoords(
  parsedLat: number,
  parsedLng: number,
  locInfo: { label: string; city: string; lat: number; lng: number },
  idx: number,
  seed: string,
): { lat: number; lng: number } {
  const hasSpecificNeighborhood = locInfo.label !== locInfo.city;
  const inBounds =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat < -25 &&
    parsedLat > -29 &&
    parsedLng < -47 &&
    parsedLng > -50;
  const preciseEnough =
    inBounds && !isLowPrecisionCoord(parsedLat) && !isLowPrecisionCoord(parsedLng);
  if (preciseEnough) {
    const distKm = haversineKm(parsedLat, parsedLng, locInfo.lat, locInfo.lng);
    const maxAllowedKm = hasSpecificNeighborhood ? 1.8 : 4.0;
    if (distKm <= maxAllowedKm) {
      return { lat: parsedLat, lng: parsedLng };
    }
  }
  return jitteredNeighborhoodCoord(locInfo.lat, locInfo.lng, idx, seed);
}

function inferLocation(
  title: string,
  placeHint: string | undefined,
  description: string | undefined,
  defaultCity: string,
): { label: string; city: string; lat: number; lng: number } {
  const detectedCity = inferCityFromText(`${title} ${placeHint ?? ''}`, defaultCity);
  // Extract explicit structured neighborhood segments first (e.g. "| Bairro |" or "no bairro X")
  const explicitSegments: string[] = [];
  const pipeParts = title.split('|').map((s) => s.trim());
  if (pipeParts.length >= 2) {
    explicitSegments.push(pipeParts[pipeParts.length - 2]);
  }
  const noBairroMatch = `${title} ${description ?? ''}`.match(
    /no bairro\s+([A-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇa-záàâãéèêíïóôõöúç0-9 ]{3,32}?)(?:,|\.| em |-|$|\s+com\b|\s+na\b|\s+pr[óo]x|\s+e\s)/i,
  );
  if (noBairroMatch?.[1]) {
    explicitSegments.push(noBairroMatch[1].trim());
  }

  const sources = [...explicitSegments, placeHint ?? '', title, description ?? ''];
  const cityEntries = SORTED_REGIONAL_GEO.filter((entry) => entry.city === detectedCity);

  for (const source of sources) {
    if (!source) continue;
    const lower = source.toLowerCase();
    for (const entry of cityEntries) {
      if (containsWholeTerm(lower, entry.match)) {
        return { label: entry.label, city: entry.city, lat: entry.lat, lng: entry.lng };
      }
    }
    if (containsWholeTerm(lower, 'centro')) {
      const center = CITY_CENTERS[detectedCity] ?? CITY_CENTERS['Itajaí'];
      return { label: 'Centro', city: detectedCity, lat: center.lat, lng: center.lng };
    }
  }

  const center = CITY_CENTERS[detectedCity] ?? CITY_CENTERS['Itajaí'];
  return { label: detectedCity, city: detectedCity, lat: center.lat, lng: center.lng };
}

function buildAgencyContacts(agencyId: string): { contactPhone?: string; whatsappUrl?: string } {
  const agency = AGENCY_BY_ID.get(agencyId);
  if (!agency) return {};
  return {
    contactPhone: agency.phone,
    whatsappUrl: agency.whatsapp ? `https://wa.me/${agency.whatsapp}` : undefined,
  };
}

function parseBRLAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.trim();
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned.replace(/\.(?=\d{3}\b)/g, '');
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function extractMoneyAfterLabel(text: string, labelPattern: string): number {
  const regex = new RegExp(`${labelPattern}[^0-9]{0,28}R\\$?\\s*([0-9][0-9.]*(?:,[0-9]{1,2})?)`, 'i');
  const match = text.match(regex);
  return match ? parseBRLAmount(match[1]) : 0;
}

function extractMonthlyRent(text: string, jsonPrice: number): number {
  if (jsonPrice >= 600 && jsonPrice <= 35000) return jsonPrice;
  const afterPatterns = [
    'Valor\\s+do\\s+aluguel',
    'Pre[çc]o\\s+de\\s+aluguel',
    'Aluguel\\s*:',
    'Loca[çc][ãa]o\\s*:',
    'Alugar',
    'Aluguel',
    'Loca[çc][ãa]o',
  ];
  for (const pattern of afterPatterns) {
    const val = extractMoneyAfterLabel(text, pattern);
    if (val >= 600 && val <= 35000) return val;
  }
  // Pattern where amount precedes label (e.g., "R$ 2.400 Preço de Aluguel")
  const beforeMatch = text.match(
    /R\$\s*([0-9][0-9.]*(?:,[0-9]{1,2})?)\s*(?:\/\s*m[eê]s|Pre[çc]o\s+de\s+aluguel|Aluguel)/i,
  );
  if (beforeMatch) {
    const val = parseBRLAmount(beforeMatch[1]);
    if (val >= 600 && val <= 35000) return val;
  }
  const urlMatch = text.match(/Aluguel[^"']*?Valor%3A\+R%24\+([0-9.,]+)/i);
  if (urlMatch) {
    const val = parseBRLAmount(urlMatch[1]);
    if (val >= 600 && val <= 35000) return val;
  }
  return 0;
}

function extractSalePrice(text: string, jsonPrice: number): number {
  if (jsonPrice >= 100000 && jsonPrice <= 35000000) return jsonPrice;
  const afterPatterns = [
    'Valor\\s+de\\s+venda',
    'Pre[çc]o\\s+de\\s+venda',
    'Venda\\s*:',
    'Valor\\s+total',
    'por\\s+',
  ];
  for (const pattern of afterPatterns) {
    const val = extractMoneyAfterLabel(text, pattern);
    if (val >= 100000 && val <= 35000000) return val;
  }
  const beforeMatch = text.match(
    /R\$\s*([0-9][0-9.]*(?:,[0-9]{1,2})?)\s*(?:Pre[çc]o\s+de\s+venda|Valor\s+de\s+venda|Venda)/i,
  );
  if (beforeMatch) {
    const val = parseBRLAmount(beforeMatch[1]);
    if (val >= 100000 && val <= 35000000) return val;
  }
  return 0;
}

function extractArea(text: string, jsonArea?: unknown): number {
  if (typeof jsonArea === 'number' && Number.isFinite(jsonArea) && jsonArea > 10) {
    return Math.round(jsonArea);
  }
  const match = text.match(/([0-9]{2,4}(?:,[0-9]+)?)\s*m²/i);
  if (match) {
    const val = Number.parseFloat(match[1].replace(',', '.'));
    if (Number.isFinite(val) && val >= 15 && val <= 2000) return Math.round(val);
  }
  return 0;
}

function extractParking(text: string, amenityFeature?: unknown): number {
  if (Array.isArray(amenityFeature)) {
    for (const item of amenityFeature) {
      if (
        item &&
        typeof item === 'object' &&
        'name' in item &&
        'value' in item &&
        typeof (item as { name: unknown }).name === 'string' &&
        (item as { name: string }).name.toLowerCase().includes('vaga')
      ) {
        const val = Number((item as { value: unknown }).value);
        if (Number.isFinite(val) && val >= 0 && val <= 20) return val;
      }
    }
  }
  const match = text.match(/([0-9])\s*(?:vaga|vagas|garagem)/i);
  return match ? Number(match[1]) : 0;
}

function extractJsonLdBlocks(html: string): Array<Record<string, unknown>> {
  const results: Array<Record<string, unknown>> = [];
  const regex = /<script[^>]+type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        results.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return results;
}

function normalizePhotoKey(rawUrl: string): string {
  let target = rawUrl;
  try {
    if (rawUrl.startsWith('/api/image-proxy')) {
      const parsed = new URL(rawUrl, 'http://localhost');
      target = parsed.searchParams.get('url') || rawUrl;
    }
    const u = new URL(target);
    const cleanPath = u.pathname
      .toLowerCase()
      .replace(/\/(thumb|small|medium|large|md|sm|lg|g1|g2)_/g, '/')
      .replace(/-\d{2,4}x\d{2,4}(?=\.[a-z0-9]+$)/g, '')
      .replace(/(_(?:thumb|small|medium|large|md|sm|lg|w\d+))(?=\.[a-z0-9]+$)/g, '');
    return `${u.hostname.toLowerCase()}${cleanPath}`;
  } catch {
    return rawUrl.split('?')[0].toLowerCase();
  }
}

function uniqueProxiedPhotos(rawUrls: unknown, title: string): RawPhoto[] {
  const seen = new Set<string>();
  const list: RawPhoto[] = [];
  const candidates = Array.isArray(rawUrls)
    ? rawUrls
    : typeof rawUrls === 'string'
      ? [rawUrls]
      : [];

  for (const item of candidates) {
    const urlStr =
      typeof item === 'string'
        ? item
        : item && typeof item === 'object' && 'url' in item
          ? String((item as { url: unknown }).url)
          : '';
    const proxied = toProxiedImageUrl(urlStr);
    if (!proxied) continue;
    const key = normalizePhotoKey(urlStr);
    if (seen.has(proxied) || seen.has(key)) continue;
    seen.add(proxied);
    seen.add(key);
    list.push({
      url: proxied,
      caption: `${title} — foto ${list.length + 1}`,
    });
    if (list.length >= MAX_PHOTOS_PER_LISTING) break;
  }
  return list;
}

async function fetchAllowedHtml(rawUrl: string): Promise<string | null> {
  const safeUrl = isAllowedUrl(rawUrl, ALLOWED_PAGE_HOSTS);
  if (!safeUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
      redirect: 'follow',
    });
    if (!response.ok) return null;
    const finalUrl = isAllowedUrl(response.url, ALLOWED_PAGE_HOSTS);
    if (!finalUrl) return null;
    return await response.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function scrapeApresentaMeAgency(opts: {
  agencyId: string;
  agencyName: string;
  host: string;
  indexUrl: string;
  defaultCity: string;
  purpose?: 'rent' | 'sale';
  limit?: number;
}): Promise<LiveProperty[]> {
  const purpose = opts.purpose ?? 'rent';
  const maxItems = opts.limit ?? MAX_LISTINGS_PER_AGENCY;
  const indexHtml = await fetchAllowedHtml(opts.indexUrl);
  if (!indexHtml) return [];

  const escapedHost = opts.host.replace(/\./g, '\\.');
  const linkRegex = new RegExp(`href=["'](https://${escapedHost}/[a-z0-9-]+)["']`, 'gi');
  const skipFragments = [
    '/imoveis',
    '/cadastre',
    '/solicite',
    '/contato',
    '/sobre',
    '/blog',
    '/whatsapp',
    '/equipe',
    '/politica',
    '/privacidade',
    '/trabalhe',
    '/financiamento',
    '/salas-comerciais',
    '/comercial',
    '/galpao',
  ];

  const candidateUrls: string[] = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(indexHtml)) !== null) {
    const href = match[1];
    if (seen.has(href)) continue;
    if (skipFragments.some((frag) => href.toLowerCase().includes(frag))) continue;
    if (!/(apartamento|casa|cobertura|studio|flat|loft|kitnet|sobrado)/i.test(href)) continue;
    if (href.length < 40) continue;
    seen.add(href);
    candidateUrls.push(href);
    if (candidateUrls.length >= MAX_LISTINGS_PER_AGENCY + 3) break;
  }

  const contacts = buildAgencyContacts(opts.agencyId);
  const results = await mapWithConcurrency(
    candidateUrls,
    5,
    async (url, idx): Promise<LiveProperty | null> => {
      const html = await fetchAllowedHtml(url);
      if (!html) return null;
      const blocks = extractJsonLdBlocks(html);
      const listing = blocks.find((b) => b['@type'] === 'RealEstateListing');
      if (!listing) return null;

      const rawName = cleanText(listing.name, 140);
      if (/\bcomercial\b|\bsala\b|\bgalp[ãa]o\b/i.test(rawName)) return null;
      const title = formatTitleCase(rawName) || `Imóvel para alugar em ${opts.defaultCity}`;
      const photos = uniqueProxiedPhotos(listing.image, title);
      if (photos.length === 0) return null;

      const visibleText = stripHtmlTags(html);
      const offers = listing.offers as Record<string, unknown> | undefined;
      const jsonPrice = parseBRLAmount(offers?.price ? String(offers.price) : undefined);
      const rent =
        purpose === 'sale'
          ? extractSalePrice(visibleText, jsonPrice)
          : extractMonthlyRent(visibleText, jsonPrice);
      if (purpose === 'sale' ? rent < 100000 || rent > 35000000 : rent < 600 || rent > 35000) {
        return null;
      }

      const address = listing.address as Record<string, unknown> | undefined;
      const geo = listing.geo as Record<string, unknown> | undefined;
      const description = cleanText(listing.description, 600);
      const streetAddress = cleanText(address?.streetAddress, 120);
      const locInfo = inferLocation(title, `${streetAddress} ${url}`, description, opts.defaultCity);

      const parsedLat = Number(geo?.latitude);
      const parsedLng = Number(geo?.longitude);
      const { lat, lng } = resolvePropertyCoords(parsedLat, parsedLng, locInfo, idx, url);

      const bedrooms = Number(listing.numberOfBedroomsTotal) || Number(listing.numberOfRooms) || 1;
      const bathrooms = Number(listing.numberOfBathroomsTotal) || 1;
      const condoFee = extractMoneyAfterLabel(visibleText, 'Condom[íi]nio');
      const iptu = extractMoneyAfterLabel(visibleText, 'IPTU');
      const areaSqm = extractArea(visibleText);
      const parkingSpots = extractParking(`${title} ${description} ${visibleText.slice(0, 2000)}`);
      const lowerAll = `${title} ${description}`.toLowerCase();
      const dateRaw = typeof listing.datePosted === 'string' ? listing.datePosted : '';
      const availableSince = /^\d{4}-\d{2}-\d{2}/.test(dateRaw)
        ? dateRaw.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      const safeSourceUrl = isAllowedUrl(String(listing.url || url), ALLOWED_PAGE_HOSTS);
      if (!safeSourceUrl) return null;
      const slug = safeSourceUrl.pathname.replace(/[^a-z0-9]/gi, '-').slice(-42);

      return {
        id: `live-${purpose === 'sale' ? 'sale-' : ''}${opts.agencyId}-${slug}`,
        agencyId: opts.agencyId,
        title,
        type: inferType(`${title} ${url}`),
        neighborhood: locInfo.label,
        city: locInfo.city,
        streetHint: streetAddress || `${locInfo.label}, ${locInfo.city} - SC`,
        rent,
        condoFee,
        iptu,
        areaSqm,
        bedrooms: Math.max(0, Math.min(12, Math.round(bedrooms))),
        bathrooms: Math.max(1, Math.min(12, Math.round(bathrooms))),
        parkingSpots: Math.max(0, Math.min(10, Math.round(parkingSpots))),
        furnished: /mobiliad/.test(lowerAll),
        petFriendly: /aceita pet|pet friendly|aceita animal|aceita cachorro/.test(lowerAll),
        imageUrl: photos[0].url,
        imageAlt: title,
        images: photos,
        sourceUrl: safeSourceUrl.toString(),
        sourceLabel: opts.agencyName,
        ...contacts,
        isLive: true,
        purpose,
        description:
          description ||
          `Publicação original de ${purpose === 'sale' ? 'venda' : 'locação'} da ${opts.agencyName} em ${locInfo.label}, ${locInfo.city}.`,
        highlights: [
          `${photos.length} ${photos.length === 1 ? 'foto original' : 'fotos originais'}`,
          ...(/mobiliad/.test(lowerAll) ? ['Mobiliado'] : []),
          ...(/vista.*mar|frente.*mar/.test(lowerAll) ? ['Vista para o mar'] : []),
          ...(/piscina/.test(lowerAll) ? ['Piscina'] : []),
          ...(/churrasqueira/.test(lowerAll) ? ['Churrasqueira'] : []),
        ],
        availableSince,
        lat,
        lng,
      };
    },
  );

  return results.filter((item): item is LiveProperty => item !== null).slice(0, maxItems);
}

async function scrapeKenloAgency(opts: {
  agencyId: string;
  agencyName: string;
  host: string;
  indexUrls: string[];
  defaultCity: string;
  purpose?: 'rent' | 'sale';
  limit?: number;
}): Promise<LiveProperty[]> {
  const purpose = opts.purpose ?? 'rent';
  const maxItems = opts.limit ?? MAX_LISTINGS_PER_AGENCY;
  const candidateUrls: string[] = [];
  const seen = new Set<string>();

  await Promise.all(
    opts.indexUrls.map(async (indexUrl) => {
      const indexHtml = await fetchAllowedHtml(indexUrl);
      if (!indexHtml) return;
      const pathRegex =
        /href=["']?(\/imovel\/(?:apartamento|casa|sobrado|cobertura|studio|flat|loft|kitnet)-[^"'\s>]*)["']?/gi;
      let match: RegExpExecArray | null;
      let pickedFromPage = 0;
      while ((match = pathRegex.exec(indexHtml)) !== null) {
        const fullUrl = `https://${opts.host}${match[1]}`;
        if (seen.has(fullUrl)) continue;
        seen.add(fullUrl);
        candidateUrls.push(fullUrl);
        pickedFromPage += 1;
        if (pickedFromPage >= 15) break;
      }
    }),
  );

  const contacts = buildAgencyContacts(opts.agencyId);
  const results = await mapWithConcurrency(
    candidateUrls.slice(0, maxItems + 6),
    5,
    async (url, idx): Promise<LiveProperty | null> => {
      const html = await fetchAllowedHtml(url);
      if (!html) return null;
      const blocks = extractJsonLdBlocks(html);
      const listing = blocks.find((b) => b['@type'] === 'RealEstateListing');
      if (!listing) return null;

      const rawName = cleanText(listing.name, 140);
      if (/\bcomercial\b|\bsala\b|\bgalp[ãa]o\b/i.test(rawName)) return null;
      const title = formatTitleCase(rawName) || `Imóvel para alugar em ${opts.defaultCity}`;
      const photos = uniqueProxiedPhotos(listing.image, title);
      if (photos.length === 0) return null;

      const visibleText = stripHtmlTags(html);
      const offers = listing.offers as Record<string, unknown> | undefined;
      const rawPrice = offers?.price;
      const jsonPrice =
        typeof rawPrice === 'number'
          ? Math.round(rawPrice)
          : parseBRLAmount(rawPrice ? String(rawPrice) : undefined);
      const rent =
        purpose === 'sale'
          ? extractSalePrice(visibleText, jsonPrice)
          : extractMonthlyRent(visibleText, jsonPrice);
      if (purpose === 'sale' ? rent < 100000 || rent > 35000000 : rent < 600 || rent > 35000) {
        return null;
      }

      const about = listing.about as Record<string, unknown> | undefined;
      const contained = about?.containedInPlace as Record<string, unknown> | undefined;
      const placeName = cleanText(contained?.name, 80);
      const description = cleanText(listing.description, 600);
      const locInfo = inferLocation(title, `${placeName} ${url}`, description, opts.defaultCity);
      const floorSize = about?.floorSize as Record<string, unknown> | undefined;

      const bedrooms = Number(about?.numberOfRooms) || 1;
      const bathrooms = Number(about?.numberOfBathroomsTotal) || 1;
      const areaSqm = extractArea(visibleText, floorSize?.value);
      const parkingSpots = extractParking(visibleText, about?.amenityFeature);
      const condoFee = extractMoneyAfterLabel(visibleText, 'Condom[íi]nio');
      const iptu = extractMoneyAfterLabel(visibleText, 'IPTU');
      const lowerAll = `${title} ${description}`.toLowerCase();
      const dateRaw = typeof listing.dateModified === 'string' ? listing.dateModified : '';
      const availableSince = /^\d{4}-\d{2}-\d{2}/.test(dateRaw)
        ? dateRaw.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      const safeSourceUrl = isAllowedUrl(String(listing.url || url), ALLOWED_PAGE_HOSTS);
      if (!safeSourceUrl) return null;

      const codeMatch = safeSourceUrl.pathname.match(/\/([A-Z0-9-]+)$/);
      const idSuffix = (codeMatch ? codeMatch[1] : `item-${idx}`).toLowerCase();

      return {
        id: `live-${purpose === 'sale' ? 'sale-' : ''}${opts.agencyId}-${idSuffix}`,
        agencyId: opts.agencyId,
        title,
        type: inferType(`${String(about?.['@type'] ?? '')} ${title} ${url}`),
        neighborhood: locInfo.label,
        city: locInfo.city,
        streetHint: placeName
          ? `${placeName}, ${locInfo.city} - SC`
          : `${locInfo.label}, ${locInfo.city} - SC`,
        rent,
        condoFee,
        iptu,
        areaSqm,
        bedrooms: Math.max(0, Math.min(12, Math.round(bedrooms))),
        bathrooms: Math.max(1, Math.min(12, Math.round(bathrooms))),
        parkingSpots: Math.max(0, Math.min(10, Math.round(parkingSpots))),
        furnished: /mobiliad/.test(lowerAll),
        petFriendly: /aceita pet|pet friendly|aceita animal|aceita cachorro/.test(lowerAll),
        imageUrl: photos[0].url,
        imageAlt: title,
        images: photos,
        sourceUrl: safeSourceUrl.toString(),
        sourceLabel: opts.agencyName,
        ...contacts,
        isLive: true,
        purpose,
        description:
          description ||
          `Anúncio de ${purpose === 'sale' ? 'venda' : 'locação'} em ${locInfo.label}, ${locInfo.city} (${opts.agencyName}).`,
        highlights: [
          `${photos.length} ${photos.length === 1 ? 'foto original' : 'fotos originais'}`,
          ...(/mobiliad/.test(lowerAll) ? ['Mobiliado'] : []),
          ...(/sacada|varanda/.test(lowerAll) ? ['Com sacada'] : []),
          ...(/churrasqueira/.test(lowerAll) ? ['Churrasqueira'] : []),
          ...(parkingSpots > 0
            ? [`${parkingSpots} ${parkingSpots === 1 ? 'vaga' : 'vagas'} de garagem`]
            : []),
        ],
        availableSince,
        ...jitteredNeighborhoodCoord(locInfo.lat, locInfo.lng, idx, url),
      };
    },
  );

  return results
    .filter((item): item is LiveProperty => item !== null)
    .slice(0, maxItems);
}

async function scrapeSigastrAgency(opts: {
  agencyId: string;
  agencyName: string;
  host: string;
  cdnFolder: string;
  indexUrls: string[];
  citySlugMatch: RegExp;
  defaultCity: string;
  purpose?: 'rent' | 'sale';
  limit?: number;
}): Promise<LiveProperty[]> {
  const purpose = opts.purpose ?? 'rent';
  const maxItems = opts.limit ?? MAX_LISTINGS_PER_AGENCY;
  const candidateUrls: string[] = [];
  const seen = new Set<string>();
  const pathPrefix = purpose === 'sale' ? 'venda-' : 'locacao-anual-';

  for (const idxUrl of opts.indexUrls) {
    const html = await fetchAllowedHtml(idxUrl);
    if (!html) continue;
    const regex = new RegExp(`href=["']?(/imovel/${pathPrefix}[^"'\\s>]+/[0-9]+)["']?`, 'gi');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const fullUrl = `https://${opts.host}${match[1]}`;
      if (seen.has(fullUrl)) continue;
      if (!opts.citySlugMatch.test(fullUrl)) continue;
      if (/terreno|lote|sala-comercial|galpao|ponto-comercial/i.test(fullUrl)) continue;
      seen.add(fullUrl);
      candidateUrls.push(fullUrl);
      if (candidateUrls.length >= maxItems + 4) break;
    }
    if (candidateUrls.length >= maxItems + 4) break;
  }

  const contacts = buildAgencyContacts(opts.agencyId);
  const results = await mapWithConcurrency(
    candidateUrls,
    4,
    async (url, idx): Promise<LiveProperty | null> => {
      const html = await fetchAllowedHtml(url);
      if (!html) return null;
      const blocks = extractJsonLdBlocks(html);
      const listing = blocks.find((b) => b['@type'] === 'RealEstateListing');
      if (!listing) return null;

      const rawName = cleanText(listing.name, 140);
      if (/\bcomercial\b|\bsala\b|\bgalp[ãa]o\b|\bterreno\b|\blote\b/i.test(rawName)) return null;
      const title =
        formatTitleCase(rawName) ||
        `Imóvel ${purpose === 'sale' ? 'à venda' : 'para alugar'} em ${opts.defaultCity}`;

      const idMatch = url.match(/\/([0-9]+)$/);
      const listingCode = idMatch ? idMatch[1] : `s${idx}`;

      const fullImgMatches =
        purpose === 'sale'
          ? html.match(
              new RegExp(
                `https://d78txhfo8gp8r\\.cloudfront\\.net/${opts.cdnFolder}/img_(?:edificios|imoveis|venda|locacao)/g1_[^"'\\s>)]+\\.(?:jpg|jpeg|webp|png)`,
                'gi',
              ),
            ) ?? []
          : html.match(
              new RegExp(
                `https://d78txhfo8gp8r\\.cloudfront\\.net/${opts.cdnFolder}/img_locacao/g1_${listingCode}_[^"'\\s>)]+\\.(?:jpg|jpeg|webp|png)`,
                'gi',
              ),
            ) ?? [];
      const fallbackImg = Array.isArray(listing.image)
        ? listing.image
        : typeof listing.image === 'string'
          ? [listing.image]
          : [];
      const photos = uniqueProxiedPhotos(
        fullImgMatches.length > 0 ? fullImgMatches : fallbackImg,
        title,
      );
      if (photos.length === 0) return null;

      const visibleText = stripHtmlTags(html);
      const mainEntity = listing.mainEntity as Record<string, unknown> | undefined;
      const offers = (listing.offers || mainEntity?.offers) as
        | Record<string, unknown>
        | undefined;
      const rawPrice = offers?.price;
      const jsonPrice =
        typeof rawPrice === 'number'
          ? Math.round(rawPrice)
          : parseBRLAmount(rawPrice ? String(rawPrice) : undefined);
      const rent =
        purpose === 'sale'
          ? extractSalePrice(visibleText, jsonPrice)
          : extractMonthlyRent(visibleText, jsonPrice);
      if (purpose === 'sale' ? rent < 100000 || rent > 35000000 : rent < 600 || rent > 35000) {
        return null;
      }

      const description = cleanText(listing.description, 600);
      const mainAddress = mainEntity?.address as Record<string, unknown> | undefined;
      const structuredHint = [
        cleanText(mainAddress?.addressSubLocality, 80),
        cleanText(mainAddress?.addressLocality, 80),
      ]
        .filter(Boolean)
        .join(' ');
      const locInfo = inferLocation(
        title,
        `${structuredHint} ${url}`.trim(),
        description,
        opts.defaultCity,
      );
      const condoFee = extractMoneyAfterLabel(visibleText, 'Condom[íi]nio');
      const iptu = extractMoneyAfterLabel(visibleText, 'IPTU');
      const areaSqm = extractArea(visibleText);
      const bedMatch = `${title} ${visibleText}`.match(/([0-9])\s*(?:dorm|quarto|su[íi]te)/i);
      const bedrooms = bedMatch ? Number(bedMatch[1]) : 1;
      const bathMatch = visibleText.match(/([0-9])\s*banheir/i);
      const bathrooms = bathMatch ? Number(bathMatch[1]) : 1;
      const parkingSpots = extractParking(`${title} ${description}`);
      const lowerAll = `${title} ${description}`.toLowerCase();

      const safeSourceUrl = isAllowedUrl(String(listing.url || url), ALLOWED_PAGE_HOSTS);
      if (!safeSourceUrl) return null;

      return {
        id: `live-${purpose === 'sale' ? 'sale-' : ''}${opts.agencyId}-${listingCode}`,
        agencyId: opts.agencyId,
        title,
        type: inferType(`${title} ${url}`),
        neighborhood: locInfo.label,
        city: locInfo.city,
        streetHint: `${locInfo.label}, ${locInfo.city} - SC`,
        rent,
        condoFee,
        iptu,
        areaSqm,
        bedrooms: Math.max(0, Math.min(12, bedrooms)),
        bathrooms: Math.max(1, Math.min(12, bathrooms)),
        parkingSpots: Math.max(0, Math.min(10, parkingSpots)),
        furnished: /mobiliad/.test(lowerAll),
        petFriendly: /aceita pet|pet friendly|aceita animal|aceita cachorro/.test(lowerAll),
        imageUrl: photos[0].url,
        imageAlt: title,
        images: photos,
        sourceUrl: safeSourceUrl.toString(),
        sourceLabel: opts.agencyName,
        ...contacts,
        isLive: true,
        purpose,
        description:
          description ||
          `Imóvel disponível para ${purpose === 'sale' ? 'venda' : 'locação anual'} em ${locInfo.label}, ${locInfo.city}.`,
        highlights: [
          `${photos.length} ${photos.length === 1 ? 'foto original' : 'fotos originais'}`,
          ...(/mobiliad/.test(lowerAll) ? ['Mobiliado'] : []),
          ...(/sacada|varanda/.test(lowerAll) ? ['Com sacada'] : []),
          ...(/churrasqueira/.test(lowerAll) ? ['Churrasqueira'] : []),
        ],
        availableSince: new Date().toISOString().slice(0, 10),
        ...jitteredNeighborhoodCoord(locInfo.lat, locInfo.lng, idx, url),
      };
    },
  );

  return results
    .filter((item): item is LiveProperty => item !== null)
    .slice(0, maxItems);
}

async function scrapeBemImoveis(purpose: 'rent' | 'sale' = 'rent'): Promise<LiveProperty[]> {
  const indexTargets: Array<{ url: string; limit: number }> =
    purpose === 'sale'
      ? [
          { url: 'https://bemimoveis.com/imoveis/venda/apartamento/itajai', limit: 14 },
          { url: 'https://bemimoveis.com/imoveis/venda/casa/itajai', limit: 8 },
          { url: 'https://bemimoveis.com/imoveis/venda/apartamento/balneario-camboriu', limit: 10 },
          { url: 'https://bemimoveis.com/imoveis/venda/apartamento/camboriu', limit: 4 },
          { url: 'https://bemimoveis.com/imoveis/venda/apartamento/navegantes', limit: 10 },
          { url: 'https://bemimoveis.com/imoveis/venda/casa/navegantes', limit: 6 },
        ]
      : [
          { url: 'https://bemimoveis.com/imoveis/alugar/apartamento/itajai?page=3', limit: 45 },
          { url: 'https://bemimoveis.com/imoveis/alugar/casa/itajai?page=2', limit: 20 },
          { url: 'https://bemimoveis.com/imoveis/alugar/kitnet/itajai', limit: 14 },
          { url: 'https://bemimoveis.com/imoveis/alugar/apartamento/balneario-camboriu', limit: 21 },
          { url: 'https://bemimoveis.com/imoveis/alugar/casa/balneario-camboriu', limit: 5 },
          { url: 'https://bemimoveis.com/imoveis/alugar/apartamento/camboriu', limit: 8 },
          { url: 'https://bemimoveis.com/imoveis/alugar/apartamento/itapema', limit: 2 },
          { url: 'https://bemimoveis.com/imoveis/alugar/apartamento/navegantes', limit: 10 },
          { url: 'https://bemimoveis.com/imoveis/alugar/kitnet/navegantes', limit: 6 },
          { url: 'https://bemimoveis.com/imoveis/alugar/apartamento/ilhota', limit: 2 },
        ];
  const candidateUrls: string[] = [];
  const seen = new Set<string>();

  await Promise.all(
    indexTargets.map(async ({ url: indexUrl, limit }) => {
      const html = await fetchAllowedHtml(indexUrl);
      if (!html) return;
      const regex = /href=["']?(\/imovel\/[a-z0-9-]+)["']?/gi;
      let match: RegExpExecArray | null;
      let picked = 0;
      while ((match = regex.exec(html)) !== null) {
        const fullUrl = `https://bemimoveis.com${match[1]}`;
        if (seen.has(fullUrl)) continue;
        seen.add(fullUrl);
        candidateUrls.push(fullUrl);
        picked += 1;
        if (picked >= limit) break;
      }
    }),
  );

  const contacts = buildAgencyContacts('bem-imoveis');
  const results = await mapWithConcurrency(
    candidateUrls,
    6,
    async (url, idx): Promise<LiveProperty | null> => {
      const html = await fetchAllowedHtml(url);
      if (!html) return null;
      const blocks = extractJsonLdBlocks(html);
      const listing = blocks.find((b) => b['@type'] === 'RealEstateListing');
      if (!listing) return null;

      const rawName = cleanText(listing.name, 140);
      if (/\bcomercial\b|\bsala\b|\bgalp[ãa]o\b/i.test(rawName)) return null;
      const title = formatTitleCase(rawName) || 'Imóvel para alugar em Itajaí';
      const photos = uniqueProxiedPhotos(listing.image, title);
      if (photos.length === 0) return null;

      const offersField = listing.offers;
      const offerList = Array.isArray(offersField)
        ? (offersField as Array<Record<string, unknown>>)
        : offersField && typeof offersField === 'object'
          ? [offersField as Record<string, unknown>]
          : [];
      const offerKeyword = purpose === 'sale' ? 'Sell' : 'LeaseOut';
      const targetOffer =
        offerList.find((o) => String(o.businessFunction || '').includes(offerKeyword)) ||
        offerList[0];
      const priceSpec = targetOffer?.priceSpecification as Record<string, unknown> | undefined;
      const rawPrice = priceSpec?.price ?? targetOffer?.price;
      const jsonPrice =
        typeof rawPrice === 'number'
          ? Math.round(rawPrice)
          : parseBRLAmount(rawPrice ? String(rawPrice) : undefined);

      const visibleText = stripHtmlTags(html);
      const rent =
        purpose === 'sale'
          ? extractSalePrice(visibleText, jsonPrice)
          : extractMonthlyRent(visibleText, jsonPrice);
      if (purpose === 'sale' ? rent < 100000 || rent > 35000000 : rent < 600 || rent > 35000) {
        return null;
      }

      const about = listing.about as Record<string, unknown> | undefined;
      const geo = about?.geo as Record<string, unknown> | undefined;
      const floorSize = about?.floorSize as Record<string, unknown> | undefined;
      const description = cleanText(listing.description, 600);
      const locInfo = inferLocation(title, url, description, 'Itajaí');
      const condoFee = extractMoneyAfterLabel(visibleText, 'Condom[íi]nio');
      const iptu = extractMoneyAfterLabel(visibleText, 'IPTU');
      const areaSqm = extractArea(visibleText, floorSize?.value);
      const bedrooms =
        Number(about?.numberOfBedrooms) ||
        Number(about?.numberOfRooms) ||
        Number(`${title} ${visibleText}`.match(/([0-9])\s*(?:quarto|dorm)/i)?.[1] ?? 1);
      const bathrooms =
        Number(about?.numberOfBathroomsTotal) ||
        Number(visibleText.match(/([0-9])\s*banheir/i)?.[1] ?? 1);
      const parkingSpots = extractParking(`${title} ${description}`);
      const lowerAll = `${title} ${description}`.toLowerCase();

      const parsedLat = Number(geo?.latitude);
      const parsedLng = Number(geo?.longitude);
      const { lat, lng } = resolvePropertyCoords(parsedLat, parsedLng, locInfo, idx, url);

      const dateRaw = typeof listing.dateModified === 'string' ? listing.dateModified : '';
      const availableSince = /^\d{4}-\d{2}-\d{2}/.test(dateRaw)
        ? dateRaw.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      const safeSourceUrl = isAllowedUrl(String(listing.url || url), ALLOWED_PAGE_HOSTS);
      if (!safeSourceUrl) return null;
      const slug = safeSourceUrl.pathname.replace(/[^a-z0-9]/gi, '-').slice(-40);

      return {
        id: `live-${purpose === 'sale' ? 'sale-' : ''}bem-${slug}`,
        agencyId: 'bem-imoveis',
        title,
        type: inferType(`${String(about?.additionalType ?? '')} ${title} ${url}`),
        neighborhood: locInfo.label,
        city: locInfo.city,
        streetHint: `${locInfo.label}, ${locInfo.city} - SC`,
        rent,
        condoFee,
        iptu,
        areaSqm,
        bedrooms: Math.max(0, Math.min(12, Math.round(bedrooms))),
        bathrooms: Math.max(1, Math.min(12, Math.round(bathrooms))),
        parkingSpots: Math.max(0, Math.min(10, Math.round(parkingSpots))),
        furnished: /mobiliad/.test(lowerAll),
        petFriendly: /aceita pet|pet friendly|aceita animal|aceita cachorro/.test(lowerAll),
        imageUrl: photos[0].url,
        imageAlt: title,
        images: photos,
        sourceUrl: safeSourceUrl.toString(),
        sourceLabel: 'Bem Imóveis',
        ...contacts,
        isLive: true,
        purpose,
        description:
          description ||
          `Imóvel disponível para ${purpose === 'sale' ? 'venda' : 'locação'} em ${locInfo.label}, ${locInfo.city}.`,
        highlights: [
          `${photos.length} ${photos.length === 1 ? 'foto original' : 'fotos originais'}`,
          ...(/mobiliad/.test(lowerAll) ? ['Mobiliado'] : []),
          ...(/sacada|varanda/.test(lowerAll) ? ['Com sacada'] : []),
          ...(/churrasqueira/.test(lowerAll) ? ['Churrasqueira'] : []),
          ...(/piscina/.test(lowerAll) ? ['Piscina'] : []),
        ],
        availableSince,
        lat,
        lng,
      };
    },
  );

  return results
    .filter((item): item is LiveProperty => item !== null)
    .slice(0, purpose === 'sale' ? 36 : 110);
}

async function scrapeGilmaraIlhota(purpose: 'rent' | 'sale' = 'rent'): Promise<LiveProperty[]> {
  const indexUrls =
    purpose === 'sale'
      ? [
          'https://www.gilmaracunhacorretora.com.br/casa/a-venda/ilhota-sc',
          'https://www.gilmaracunhacorretora.com.br/apartamento/a-venda/ilhota-sc',
        ]
      : [
          'https://www.gilmaracunhacorretora.com.br/casa/para-alugar/ilhota-sc',
          'https://www.gilmaracunhacorretora.com.br/apartamento/para-alugar/ilhota-sc',
        ];
  const candidateUrls: string[] = [];
  const seen = new Set<string>();

  await Promise.all(
    indexUrls.map(async (idxUrl) => {
      const html = await fetchAllowedHtml(idxUrl);
      if (!html) return;
      const regex = /href=["']?(\/imovel\/[a-z0-9-]+ilhota[a-z0-9-]*)["']?/gi;
      let match: RegExpExecArray | null;
      let picked = 0;
      while ((match = regex.exec(html)) !== null) {
        const fullUrl = `https://www.gilmaracunhacorretora.com.br${match[1]}`;
        if (seen.has(fullUrl)) continue;
        seen.add(fullUrl);
        candidateUrls.push(fullUrl);
        picked += 1;
        if (picked >= 10) break;
      }
    }),
  );

  const contacts = buildAgencyContacts('gilmara-ilhota');
  const results = await mapWithConcurrency(
    candidateUrls.slice(0, MAX_LISTINGS_PER_AGENCY),
    4,
    async (url, idx): Promise<LiveProperty | null> => {
      const html = await fetchAllowedHtml(url);
      if (!html) return null;

      const rawTitle = cleanText(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '', 140);
      if (!rawTitle || /\bgalp[ãa]o\b|\bsala comercial\b/i.test(rawTitle)) return null;
      const title = rawTitle.replace(/\s+por\s+R\$\s*[0-9.,]+/i, '').trim();

      const imgUrls = [
        ...new Set(
          html.match(/https:\/\/cdn3\.praedium\.com\.br\/[^"'\s>)]+_md\.jpg/gi) ?? [],
        ),
      ];
      const photos = uniqueProxiedPhotos(imgUrls, title);
      if (photos.length === 0) return null;

      const visibleText = stripHtmlTags(html);
      const rent =
        purpose === 'sale'
          ? extractSalePrice(`${rawTitle} ${visibleText}`, 0)
          : extractMonthlyRent(`${rawTitle} ${visibleText}`, 0);
      if (purpose === 'sale' ? rent < 100000 || rent > 35000000 : rent < 600 || rent > 35000) {
        return null;
      }

      const locInfo = inferLocation(title, url, visibleText.slice(0, 1200), 'Ilhota');
      const condoFee = extractMoneyAfterLabel(visibleText, 'Condom[íi]nio');
      const iptu = extractMoneyAfterLabel(visibleText, 'IPTU');
      const areaSqm = extractArea(`${rawTitle} ${visibleText}`);
      const bedrooms = Number(`${rawTitle} ${visibleText}`.match(/([0-9])\s*(?:quart|dorm)/i)?.[1] ?? 1);
      const bathrooms = Number(`${rawTitle} ${visibleText}`.match(/([0-9])\s*banheir/i)?.[1] ?? 1);
      const parkingSpots = extractParking(`${rawTitle} ${visibleText.slice(0, 1800)}`);
      const lowerAll = `${title} ${visibleText.slice(0, 1500)}`.toLowerCase();

      const idMatch = url.match(/id-([0-9]+)/i);
      const idSuffix = idMatch ? idMatch[1] : `g${idx}`;

      return {
        id: `live-${purpose === 'sale' ? 'sale-' : ''}gilmara-${idSuffix}`,
        agencyId: 'gilmara-ilhota',
        title,
        type: inferType(`${title} ${url}`),
        neighborhood: locInfo.label,
        city: 'Ilhota',
        streetHint: `${locInfo.label}, Ilhota - SC`,
        rent,
        condoFee,
        iptu,
        areaSqm,
        bedrooms: Math.max(0, Math.min(12, bedrooms)),
        bathrooms: Math.max(1, Math.min(12, bathrooms)),
        parkingSpots: Math.max(0, Math.min(10, parkingSpots)),
        furnished: /mobiliad/.test(lowerAll),
        petFriendly: /aceita pet|pet friendly|aceita animal/.test(lowerAll),
        imageUrl: photos[0].url,
        imageAlt: title,
        images: photos,
        sourceUrl: url,
        sourceLabel: 'Gilmara Cunha Imóveis',
        ...contacts,
        isLive: true,
        purpose,
        description: `Anúncio de ${purpose === 'sale' ? 'venda' : 'locação'} em ${locInfo.label}, Ilhota - SC. Entre em contato direto com Gilmara Cunha Imóveis pelo telefone ou WhatsApp.`,
        highlights: [
          `${photos.length} ${photos.length === 1 ? 'foto original' : 'fotos originais'}`,
          ...(/mobiliad/.test(lowerAll) ? ['Mobiliado'] : []),
          ...(/garagem|vaga/.test(lowerAll) ? ['Com garagem'] : []),
        ],
        availableSince: new Date().toISOString().slice(0, 10),
        ...jitteredNeighborhoodCoord(locInfo.lat, locInfo.lng, idx, url),
      };
    },
  );

  return results
    .filter((item): item is LiveProperty => item !== null)
    .slice(0, purpose === 'sale' ? 10 : MAX_LISTINGS_PER_AGENCY);
}

interface CachedListingsPayload {
  agencies: LiveAgency[];
  listings: LiveProperty[];
  updatedAt: string;
  fetchedAtMs: number;
}

const DISK_CACHE_PATH = path.join(os.tmpdir(), 'vizin-listings-cache.json');

function loadDiskCache(): CachedListingsPayload | null {
  try {
    if (!fs.existsSync(DISK_CACHE_PATH)) return null;
    const raw = fs.readFileSync(DISK_CACHE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CachedListingsPayload>;
    if (
      Array.isArray(parsed.listings) &&
      parsed.listings.length > 0 &&
      Array.isArray(parsed.agencies) &&
      parsed.agencies.length > 0 &&
      typeof parsed.updatedAt === 'string' &&
      typeof parsed.fetchedAtMs === 'number'
    ) {
      return parsed as CachedListingsPayload;
    }
    return null;
  } catch {
    return null;
  }
}

function saveDiskCache(payload: CachedListingsPayload): void {
  try {
    fs.writeFileSync(DISK_CACHE_PATH, JSON.stringify(payload), 'utf8');
  } catch {
    // Ignore disk cache write errors
  }
}

let cachedPayload: CachedListingsPayload | null = loadDiskCache();
let inFlightFetch: Promise<CachedListingsPayload> | null = null;

async function refreshListingsCache(): Promise<CachedListingsPayload> {
  if (inFlightFetch) return inFlightFetch;
  const promise: Promise<CachedListingsPayload> = (async () => {
    const groups = await Promise.all([
      scrapeApresentaMeAgency({
        agencyId: 'brava-norte',
        agencyName: 'Brava Norte Imóveis',
        host: 'bravanorteimoveis.com.br',
        indexUrl: 'https://bravanorteimoveis.com.br/imoveis/aluguel/apartamento+casa+flat-loft-estudio/itajai',
        defaultCity: 'Itajaí',
      }),
      scrapeKenloAgency({
        agencyId: 'tradicao',
        agencyName: 'Imobiliária Tradição',
        host: 'www.tradicaoimobiliaria.com.br',
        indexUrls: [
          'https://www.tradicaoimobiliaria.com.br/imoveis/para-alugar/itajai',
          'https://www.tradicaoimobiliaria.com.br/imoveis/para-alugar/itajai?pagina=2',
          'https://www.tradicaoimobiliaria.com.br/imoveis/para-alugar/itajai?pagina=3',
        ],
        defaultCity: 'Itajaí',
      }),
      scrapeKenloAgency({
        agencyId: 'viva-imoveis',
        agencyName: 'Viva Imóveis Itajaí',
        host: 'www.vivaimoveisitajai.com.br',
        indexUrls: [
          'https://www.vivaimoveisitajai.com.br/imoveis/para-alugar/itajai',
          'https://www.vivaimoveisitajai.com.br/imoveis/para-alugar/itajai?pagina=2',
          'https://www.vivaimoveisitajai.com.br/imoveis/para-alugar/itajai?pagina=3',
          'https://www.vivaimoveisitajai.com.br/imoveis/para-alugar/itajai?pagina=4',
        ],
        defaultCity: 'Itajaí',
      }),
      scrapeSigastrAgency({
        agencyId: 'suprema',
        agencyName: 'Imobiliária Suprema',
        host: 'imobiliariasuprema.com.br',
        cdnFolder: 'suprema',
        indexUrls: [
          'https://imobiliariasuprema.com.br/imoveis/aluguel-anual/apartamento',
          'https://imobiliariasuprema.com.br/imoveis/aluguel-anual/casa',
        ],
        citySlugMatch: /itajai/i,
        defaultCity: 'Itajaí',
      }),
      scrapeBemImoveis(),
      scrapeApresentaMeAgency({
        agencyId: 'guilherme-bc',
        agencyName: 'Guilherme Ramalho Imóveis',
        host: 'guilhermeimoveis.com.br',
        indexUrl: 'https://guilhermeimoveis.com.br/imoveis/aluguel/apartamento+cobertura+flat-loft-estudio+kitnet',
        defaultCity: 'Balneário Camboriú',
      }),
      scrapeKenloAgency({
        agencyId: 'marcom-bc',
        agencyName: 'Marcom Imóveis',
        host: 'www.marcomimoveis.com.br',
        indexUrls: [
          'https://www.marcomimoveis.com.br/imoveis/para-alugar/balneario-camboriu',
          'https://www.marcomimoveis.com.br/imoveis/para-alugar/camboriu',
        ],
        defaultCity: 'Balneário Camboriú',
      }),
      scrapeSigastrAgency({
        agencyId: 'siframar-itapema',
        agencyName: 'Imobiliária Siframar',
        host: 'siframar.com.br',
        cdnFolder: 'siframar',
        indexUrls: ['https://siframar.com.br/imoveis/aluguel-anual/apartamento'],
        citySlugMatch: /itapema/i,
        defaultCity: 'Itapema',
      }),
      scrapeSigastrAgency({
        agencyId: 'chf-brusque',
        agencyName: 'CHF Imóveis',
        host: 'chfimoveis.com.br',
        cdnFolder: 'chfimoveis',
        indexUrls: [
          'https://chfimoveis.com.br/imoveis/aluguel-anual/apartamento',
          'https://chfimoveis.com.br/imoveis/aluguel-anual/casa',
        ],
        citySlugMatch: /brusque/i,
        defaultCity: 'Brusque',
      }),
      scrapeApresentaMeAgency({
        agencyId: 'tomio-gaspar',
        agencyName: 'Tomio Imóveis',
        host: 'tomioimoveis.com.br',
        indexUrl: 'https://tomioimoveis.com.br/imoveis/aluguel',
        defaultCity: 'Gaspar',
      }),
      scrapeGilmaraIlhota('rent'),
      scrapeSigastrAgency({
        agencyId: 'alianca-navegantes',
        agencyName: 'Aliança Imobiliária',
        host: 'aliancaimobiliaria.net',
        cdnFolder: 'alianca',
        indexUrls: ['https://aliancaimobiliaria.net/imoveis/aluguel/navegantes'],
        citySlugMatch: /navegantes/i,
        defaultCity: 'Navegantes',
        purpose: 'rent',
        limit: 16,
      }),
      // Real sale listings (Venda) from the same verified regional agencies
      scrapeApresentaMeAgency({
        agencyId: 'brava-norte',
        agencyName: 'Brava Norte Imóveis',
        host: 'bravanorteimoveis.com.br',
        indexUrl: 'https://bravanorteimoveis.com.br/imoveis/venda/itajai',
        defaultCity: 'Itajaí',
        purpose: 'sale',
        limit: 10,
      }),
      scrapeKenloAgency({
        agencyId: 'tradicao',
        agencyName: 'Imobiliária Tradição',
        host: 'www.tradicaoimobiliaria.com.br',
        indexUrls: ['https://www.tradicaoimobiliaria.com.br/imoveis/a-venda/itajai'],
        defaultCity: 'Itajaí',
        purpose: 'sale',
        limit: 10,
      }),
      scrapeKenloAgency({
        agencyId: 'viva-imoveis',
        agencyName: 'Viva Imóveis Itajaí',
        host: 'www.vivaimoveisitajai.com.br',
        indexUrls: ['https://www.vivaimoveisitajai.com.br/imoveis/a-venda/itajai'],
        defaultCity: 'Itajaí',
        purpose: 'sale',
        limit: 10,
      }),
      scrapeSigastrAgency({
        agencyId: 'suprema',
        agencyName: 'Imobiliária Suprema',
        host: 'imobiliariasuprema.com.br',
        cdnFolder: 'suprema',
        indexUrls: ['https://imobiliariasuprema.com.br/imoveis/venda/apartamento'],
        citySlugMatch: /itajai/i,
        defaultCity: 'Itajaí',
        purpose: 'sale',
        limit: 10,
      }),
      scrapeBemImoveis('sale'),
      scrapeApresentaMeAgency({
        agencyId: 'guilherme-bc',
        agencyName: 'Guilherme Ramalho Imóveis',
        host: 'guilhermeimoveis.com.br',
        indexUrl: 'https://guilhermeimoveis.com.br/imoveis/venda',
        defaultCity: 'Balneário Camboriú',
        purpose: 'sale',
        limit: 10,
      }),
      scrapeKenloAgency({
        agencyId: 'marcom-bc',
        agencyName: 'Marcom Imóveis',
        host: 'www.marcomimoveis.com.br',
        indexUrls: ['https://www.marcomimoveis.com.br/imoveis/a-venda/balneario-camboriu'],
        defaultCity: 'Balneário Camboriú',
        purpose: 'sale',
        limit: 10,
      }),
      scrapeSigastrAgency({
        agencyId: 'siframar-itapema',
        agencyName: 'Imobiliária Siframar',
        host: 'siframar.com.br',
        cdnFolder: 'siframar',
        indexUrls: ['https://siframar.com.br/imoveis/venda/apartamento'],
        citySlugMatch: /itapema|porto-belo|bombinhas/i,
        defaultCity: 'Itapema',
        purpose: 'sale',
        limit: 8,
      }),
      scrapeSigastrAgency({
        agencyId: 'chf-brusque',
        agencyName: 'CHF Imóveis',
        host: 'chfimoveis.com.br',
        cdnFolder: 'chfimoveis',
        indexUrls: ['https://chfimoveis.com.br/imoveis/venda/apartamento'],
        citySlugMatch: /brusque|itajai/i,
        defaultCity: 'Brusque',
        purpose: 'sale',
        limit: 8,
      }),
      scrapeApresentaMeAgency({
        agencyId: 'tomio-gaspar',
        agencyName: 'Tomio Imóveis',
        host: 'tomioimoveis.com.br',
        indexUrl: 'https://tomioimoveis.com.br/imoveis/venda',
        defaultCity: 'Gaspar',
        purpose: 'sale',
        limit: 6,
      }),
      scrapeGilmaraIlhota('sale'),
      scrapeSigastrAgency({
        agencyId: 'alianca-navegantes',
        agencyName: 'Aliança Imobiliária',
        host: 'aliancaimobiliaria.net',
        cdnFolder: 'alianca',
        indexUrls: ['https://aliancaimobiliaria.net/imoveis/venda/navegantes'],
        citySlugMatch: /navegantes/i,
        defaultCity: 'Navegantes',
        purpose: 'sale',
        limit: 18,
      }),
    ]);

    const rawListings = groups.flat();
    // Deduplicate listings by sourceUrl and by agency + normalized cover photo
    // so identical/re-posted units never show duplicate photos in the feed.
    const seenSources = new Set<string>();
    const bestByCover = new Map<string, LiveProperty>();
    const orderedKeys: string[] = [];
    for (const item of rawListings) {
      if (seenSources.has(item.sourceUrl)) continue;
      seenSources.add(item.sourceUrl);
      const coverKey = `${item.agencyId}:${normalizePhotoKey(item.imageUrl)}`;
      const existing = bestByCover.get(coverKey);
      if (!existing) {
        bestByCover.set(coverKey, item);
        orderedKeys.push(coverKey);
      } else if (item.images.length > existing.images.length) {
        bestByCover.set(coverKey, item);
      }
    }
    const listings = orderedKeys.map((k) => bestByCover.get(k)!);
    const payload: CachedListingsPayload = {
      agencies: LIVE_AGENCIES,
      listings,
      updatedAt: new Date().toISOString(),
      fetchedAtMs: Date.now(),
    };
    if (listings.length > 0) {
      cachedPayload = payload;
      saveDiskCache(payload);
    }
    return payload;
  })().finally(() => {
    inFlightFetch = null;
  });
  inFlightFetch = promise;
  return promise;
}

const app = express();
app.disable('x-powered-by');

app.get('/api/listings', async (req, res) => {
  try {
    const wantsRefresh = req.query.refresh === '1';
    const now = Date.now();
    const current = cachedPayload;
    const isFresh = current !== null && now - current.fetchedAtMs < CACHE_TTL_MS;
    const canForceRefresh =
      current === null || now - current.fetchedAtMs >= MIN_REFRESH_GAP_MS;

    if (current && (!wantsRefresh || !canForceRefresh)) {
      res.json({
        agencies: current.agencies,
        listings: current.listings,
        updatedAt: current.updatedAt,
        cached: true,
        stale: !isFresh,
      });
      if (!isFresh) {
        void refreshListingsCache().catch(() => undefined);
      }
      return;
    }

    const fresh = await refreshListingsCache();
    if (fresh.listings.length === 0) {
      res.status(502).json({
        error: 'Não foi possível carregar os anúncios públicos no momento.',
        agencies: LIVE_AGENCIES,
        listings: [],
      });
      return;
    }

    res.json({
      agencies: fresh.agencies,
      listings: fresh.listings,
      updatedAt: fresh.updatedAt,
      cached: false,
    });
  } catch {
    res.status(500).json({
      error: 'Erro ao sincronizar anúncios das imobiliárias.',
    });
  }
});

app.get('/api/image-proxy', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
  const safeUrl = isAllowedUrl(rawUrl, ALLOWED_IMAGE_HOSTS);
  if (!safeUrl) {
    res.status(400).send('Origem de imagem não permitida.');
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const upstream = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'image/avif,image/webp,image/jpeg,image/png,*/*',
      },
      redirect: 'follow',
    });

    if (!upstream.ok) {
      res.status(404).send('Imagem indisponível.');
      return;
    }

    const finalUrl = isAllowedUrl(upstream.url, ALLOWED_IMAGE_HOSTS);
    if (!finalUrl) {
      res.status(403).send('Redirecionamento de imagem não permitido.');
      return;
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      res.status(415).send('Conteúdo retornado não é uma imagem.');
      return;
    }

    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      res.status(413).send('Imagem excede o limite permitido.');
      return;
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.byteLength > MAX_IMAGE_BYTES) {
      res.status(413).send('Imagem excede o limite permitido.');
      return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch {
    res.status(502).send('Falha ao carregar imagem.');
  } finally {
    clearTimeout(timer);
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vizin server listening on http://localhost:${PORT}`);
    // Pre-warm live listings in the background without blocking startup.
    const isFresh =
      cachedPayload !== null && Date.now() - cachedPayload.fetchedAtMs < CACHE_TTL_MS;
    if (!isFresh) {
      void refreshListingsCache().catch(() => undefined);
    }
  });
}

void startServer();
