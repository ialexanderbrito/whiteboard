/**
 * Coleção de 17 avatares com cores fixas inspirados em Grok e OpenBot para o Mirio.
 * Baseado na especificação geométrica do open-bot-avatar (DominikScholz/open-bot-avatar).
 * Renderiza personagens 3D em SVG com silhuetas geométricas expressivas e cores de assinatura fixas.
 */

import { renderAvatarSvg, examples, type AvatarDefinition } from 'open-bot-avatar';

export interface AvatarPreset {
  id: string;
  name: string;
  category: 'grok' | 'openbot';
  color: string;
  definition: AvatarDefinition;
  url: string;
}

// 12 Modelos geométricos personalizados sem a palavra "bot" nos nomes
export const CUSTOM_BOT_DEFINITIONS: AvatarDefinition[] = [
  // 1. Grok: Cubo minimalista de alta tecnologia
  {
    version: 1,
    id: 'grok-core',
    name: 'Grok',
    body: {
      path: 'M28 20 H72 A8 8 0 0 1 80 28 V72 A8 8 0 0 1 72 80 H28 A8 8 0 0 1 20 72 V28 A8 8 0 0 1 28 20 Z',
    },
    eyes: {
      x: 50,
      y: 48,
      spacing: 16,
      scale: 1.15,
    },
  },

  // 2. Cyber: Cúpula aerodinâmica futurista
  {
    version: 1,
    id: 'cyber-dome',
    name: 'Cyber',
    body: {
      path: 'M22 50 C22 28 34 18 50 18 C66 18 78 28 78 50 V72 A8 8 0 0 1 70 80 H30 A8 8 0 0 1 22 72 Z',
    },
    eyes: {
      x: 50,
      y: 50,
      spacing: 16,
      scale: 1.15,
    },
  },

  // 3. Cápsula: Companheiro em formato de pílula suave
  {
    version: 1,
    id: 'capsule',
    name: 'Cápsula',
    body: {
      path: 'M30 18 H70 A16 16 0 0 1 86 34 V66 A16 16 0 0 1 70 82 H30 A16 16 0 0 1 14 66 V34 A16 16 0 0 1 30 18 Z',
    },
    eyes: {
      x: 50,
      y: 48,
      spacing: 18,
      scale: 1.15,
    },
  },

  // 4. Terminal: Monitor clássico com proporção CRT
  {
    version: 1,
    id: 'tv-screen',
    name: 'Terminal',
    body: {
      path: 'M26 22 H74 A6 6 0 0 1 80 28 V68 A6 6 0 0 1 74 74 H26 A6 6 0 0 1 20 68 V28 A6 6 0 0 1 26 22 Z',
    },
    eyes: {
      x: 50,
      y: 48,
      spacing: 16,
      scale: 1.15,
    },
  },

  // 5. Aegis: Guardião tecnológico em escudo
  {
    version: 1,
    id: 'shield-aegis',
    name: 'Aegis',
    body: {
      path: 'M26 22 H74 A6 6 0 0 1 80 28 V50 C80 66 50 78 50 78 C50 78 20 66 20 50 V28 A6 6 0 0 1 26 22 Z',
    },
    eyes: {
      x: 50,
      y: 46,
      spacing: 16,
      scale: 1.1,
    },
  },

  // 6. Hexa: Núcleo cibernético hexagonal
  {
    version: 1,
    id: 'hex-core',
    name: 'Hexa',
    body: {
      path: 'M50 16 L80 32 V68 L50 84 L20 68 V32 Z',
    },
    eyes: {
      x: 50,
      y: 50,
      spacing: 16,
      scale: 1.15,
    },
  },

  // 7. Prisma: Faceta geométrica em diamante
  {
    version: 1,
    id: 'diamond-prism',
    name: 'Prisma',
    body: {
      path: 'M50 14 L84 44 L50 86 L16 44 Z',
    },
    eyes: {
      x: 50,
      y: 46,
      spacing: 15,
      scale: 1.1,
    },
  },

  // 8. Nimbus: Nuvem computacional inteligente
  {
    version: 1,
    id: 'cloud-nimbus',
    name: 'Nimbus',
    body: {
      path: 'M30 68 H70 A14 14 0 0 0 74 41 A18 18 0 0 0 42 32 A16 16 0 0 0 24 50 A14 14 0 0 0 30 68 Z',
    },
    eyes: {
      x: 50,
      y: 52,
      spacing: 16,
      scale: 1.1,
    },
  },

  // 9. Nova: Entidade estelar radiante
  {
    version: 1,
    id: 'nova-star',
    name: 'Nova',
    body: {
      path: 'M34 16 H66 A8 8 0 0 1 74 24 V34 A8 8 0 0 0 82 42 H86 A6 6 0 0 1 92 48 V52 A6 6 0 0 1 86 58 H82 A8 8 0 0 0 74 66 V76 A8 8 0 0 1 66 84 H34 A8 8 0 0 1 26 76 V66 A8 8 0 0 0 18 58 H14 A6 6 0 0 1 8 52 V48 A6 6 0 0 1 14 42 H18 A8 8 0 0 0 26 34 V24 A8 8 0 0 1 34 16 Z',
    },
    eyes: {
      x: 50,
      y: 50,
      spacing: 18,
      scale: 1.2,
    },
  },

  // 10. Visor: Droid panorâmico com visor angular
  {
    version: 1,
    id: 'visor-eye',
    name: 'Visor',
    body: {
      path: 'M24 24 H76 A12 12 0 0 1 88 36 V64 A12 12 0 0 1 76 76 H24 A12 12 0 0 1 12 64 V36 A12 12 0 0 1 24 24 Z',
    },
    eyes: {
      x: 50,
      y: 50,
      spacing: 20,
      scale: 1.2,
    },
  },

  // 11. Spark: Centelha estelar cristalina
  {
    version: 1,
    id: 'spark-core',
    name: 'Spark',
    body: {
      path: 'M50 14 L62 38 L86 50 L62 62 L50 86 L38 62 L14 50 L38 38 Z',
    },
    eyes: {
      x: 50,
      y: 50,
      spacing: 14,
      scale: 1.05,
    },
  },

  // 12. Monólito: Terminal vertical esbelto
  {
    version: 1,
    id: 'monolith-tower',
    name: 'Monólito',
    body: {
      path: 'M30 14 H70 A10 10 0 0 1 80 24 V76 A10 10 0 0 1 70 86 H30 A10 10 0 0 1 20 76 V24 A10 10 0 0 1 30 14 Z',
    },
    eyes: {
      x: 50,
      y: 44,
      spacing: 16,
      scale: 1.15,
    },
  },
];

// 5 Modelos selecionados da biblioteca open-bot-avatar com nomes renomeados (sem a palavra "bot")
const SELECTED_EXAMPLES: AvatarDefinition[] = examples
  .filter((e) => ['controller', 'chat', 'lightbulb', 'mug', 'sprout'].includes(e.id))
  .map((e) => {
    const curatedNames: Record<string, string> = {
      controller: 'Arcade',
      chat: 'Echo',
      lightbulb: 'Fóton',
      mug: 'Pixel',
      sprout: 'Zenith',
    };
    return {
      ...e,
      name: curatedNames[e.id] || e.name,
    };
  });

// Exatamente 17 definições de avatares
export const ALL_BOT_DEFINITIONS: AvatarDefinition[] = [
  ...CUSTOM_BOT_DEFINITIONS,
  ...SELECTED_EXAMPLES,
];

// Cores FIXAS de assinatura para cada um dos 17 avatares (paleta vibrante de alto contraste)
export const FIXED_AVATAR_COLORS: Record<string, string> = {
  'grok-core': '#06B6D4',      // Cyber Cyan
  'cyber-dome': '#8B5CF6',     // Neon Violet
  'capsule': '#3B82F6',        // Electric Blue
  'tv-screen': '#EC4899',      // Hyper Pink
  'shield-aegis': '#0284C7',   // Sky Blue
  'hex-core': '#14B8A6',       // Matrix Teal
  'diamond-prism': '#38BDF8',  // Prism Sky
  'cloud-nimbus': '#818CF8',   // Soft Indigo
  'nova-star': '#EAB308',      // Solar Gold
  'visor-eye': '#10B981',      // Emerald Green
  'spark-core': '#F43F5E',     // Rose Coral
  'monolith-tower': '#6366F1', // Quantum Indigo
  'controller': '#A855F7',     // Arcade Purple
  'chat': '#059669',           // Digital Jade
  'lightbulb': '#F59E0B',      // Luminous Amber
  'mug': '#F97316',            // Sunset Orange
  'sprout': '#22C55E',         // Vibrant Lime
};

/**
 * Gera a string SVG com renderização volumétrica 3D do open-bot-avatar
 * ampliada para preencher o círculo sem margens vazias excessivas.
 */
export function createBotAvatarSvg(
  definition: AvatarDefinition,
  options: {
    color?: string;
    motion?: 'happy' | 'thinking' | 'idle';
    depth?: number;
  } = {}
): string {
  // Cor fixa de assinatura como padrão imutável
  const color = options.color || FIXED_AVATAR_COLORS[definition.id] || '#6366f1';
  const motion = options.motion || 'happy';
  const depth = options.depth ?? 7;

  const rawSvg = renderAvatarSvg(definition, {
    color,
    motion,
    depth,
  });

  // Extrair definições e paths do renderizador do open-bot-avatar
  const defsMatch = rawSvg.match(/<defs>([\s\S]*?)<\/defs>/);
  const defs = defsMatch ? defsMatch[1] : '';
  const bodyMatch = rawSvg.match(/<defs>[\s\S]*?<\/defs>([\s\S]*?)<\/svg>/);
  const body = bodyMatch ? bodyMatch[1] : '';

  // Escala ampliada (0.92 ao redor de 50,50) para que o personagem fique nítido e proeminente
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-avatar-id="${definition.id}" data-bot-id="${definition.id}" role="img" aria-label="${definition.name}">
    <defs>
      <radialGradient id="bg_${definition.id}" cx="50%" cy="32%" r="68%">
        <stop offset="0%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#090D16"/>
      </radialGradient>
      ${defs}
    </defs>
    <circle cx="50" cy="50" r="49" fill="url(#bg_${definition.id})"/>
    <circle cx="50" cy="50" r="48" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
    <g transform="translate(50, 50) scale(0.92) translate(-50, -50)">
      ${body}
    </g>
  </svg>`.trim().replace(/\s+/g, ' ');
}

/**
 * Converte a definição em um data URI SVG compatível com <img> e <AvatarImage>
 */
export function createBotAvatarDataUri(
  definition: AvatarDefinition,
  options?: {
    color?: string;
    motion?: 'happy' | 'thinking' | 'idle';
    depth?: number;
  }
): string {
  const svg = createBotAvatarSvg(definition, options);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Coleção exata de 17 presets de avatares com cores fixas e nomes limpos
 */
export const PRESET_AVATARS: AvatarPreset[] = ALL_BOT_DEFINITIONS.map((def) => {
  const color = FIXED_AVATAR_COLORS[def.id] || '#6366f1';
  return {
    id: def.id,
    name: def.name,
    category: def.id.includes('grok') || def.id.includes('cyber') ? 'grok' : 'openbot',
    color,
    definition: def,
    url: createBotAvatarDataUri(def, { color, motion: 'happy', depth: 7 }),
  };
});

/**
 * Retorna um avatar aleatório da coleção de 17 presets
 */
export const getRandomPresetAvatar = (): AvatarPreset => {
  const index = Math.floor(Math.random() * PRESET_AVATARS.length);
  return PRESET_AVATARS[index];
};

/**
 * Busca uma definição pelo ID
 */
export const getBotDefinitionById = (id: string): AvatarDefinition | undefined => {
  return ALL_BOT_DEFINITIONS.find((def) => def.id === id);
};

/**
 * Extrai o ID do avatar a partir de um data URI SVG gerado
 */
export function extractBotIdFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const decoded = decodeURIComponent(url);
  const match = decoded.match(/data-(?:avatar|bot)-id="([^"]+)"/);
  return match ? match[1] : null;
}

/**
 * Retorna a URL do avatar com sua cor fixa de assinatura
 */
export function renderBotAvatarWithColor(
  botId: string,
  color?: string,
  motion: 'happy' | 'thinking' | 'idle' = 'happy'
): string | null {
  const def = getBotDefinitionById(botId);
  if (!def) return null;
  const signatureColor = color || FIXED_AVATAR_COLORS[botId] || '#6366f1';
  return createBotAvatarDataUri(def, { color: signatureColor, motion, depth: 7 });
}

/**
 * Verifica se uma dada URL é um avatar no padrão do Mirio
 */
export const isPresetAvatar = (url?: string | null): boolean => {
  if (!url) return false;
  if (url.startsWith('preset:')) {
    return Boolean(getBotDefinitionById(url.slice('preset:'.length)));
  }
  return (
    url.includes('data:image/svg+xml') &&
    (url.includes('data-avatar-id') ||
      url.includes('data-bot-id') ||
      url.includes('oba-') ||
      PRESET_AVATARS.some((p) => p.url === url))
  );
};

const MAX_SYNC_PHOTO_URL_LENGTH = 2048;

/**
 * Converte um avatar preset SVG (5–31 KB) para um identificador compacto
 * ("preset:<id>", ~16 bytes) compatível com os limites de 2048 chars do
 * Firebase Auth (updateProfile) e das regras do RTDB (database.rules.json).
 */
export function serializeAvatarUrlForSync(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('preset:')) {
    const id = trimmed.slice('preset:'.length);
    return getBotDefinitionById(id) ? `preset:${id}` : null;
  }

  const botId = extractBotIdFromUrl(trimmed);
  if (botId && getBotDefinitionById(botId)) {
    return `preset:${botId}`;
  }

  // URLs externas (ex.: foto do Google) passam intactas se couberem no limite do RTDB/Auth
  return trimmed.length <= MAX_SYNC_PHOTO_URL_LENGTH ? trimmed : null;
}

/**
 * Resolve um identificador compacto ("preset:<id>") vindo do RTDB/Auth de volta
 * para a data URI SVG completa usada nos componentes <AvatarImage> / <img>.
 */
export function resolveAvatarUrlFromSync(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('preset:')) {
    const id = trimmed.slice('preset:'.length);
    return renderBotAvatarWithColor(id);
  }

  return trimmed;
}
