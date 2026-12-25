import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

export interface TreeNameEntry {
  id: string;
  nome: string;
  mensagem?: string | null;
  cor: string;
  criado_em: string;
}

const LOCAL_NAMES_KEY = 'natal-tony-nomes-v1';
const LOCAL_SUBMITTED_KEY = 'natal-tony-enviados-v1';

const ORNAMENT_COLORS = [
  '#ffd166',
  '#ff6b6b',
  '#7bf1a8',
  '#fff1b8',
  '#ff9f1c',
  '#a8dadc',
];

const SEED_ENTRIES: TreeNameEntry[] = [
  {
    id: 'seed-tony',
    nome: 'Tony Max',
    mensagem: 'Feliz Natal e um 2027 iluminado pra todo mundo!',
    cor: '#ffd166',
    criado_em: '2026-12-24T00:00:00.000Z',
  },
];

let supabaseClient: SupabaseClient | null | undefined;

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return Boolean(
    url &&
      key &&
      url.startsWith('http') &&
      !url.includes('SEU-PROJETO') &&
      !key.includes('sua-anon-key'),
  );
}

function getSupabase(): SupabaseClient | null {
  if (supabaseClient !== undefined) return supabaseClient;
  if (!isSupabaseConfigured()) {
    supabaseClient = null;
    return null;
  }
  const url = import.meta.env.VITE_SUPABASE_URL as string;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  supabaseClient = createClient(url, key, {
    auth: { persistSession: false },
  });
  return supabaseClient;
}

export function sanitizeVisitorName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 24);
}

export function validateVisitorName(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const clean = sanitizeVisitorName(raw);
  if (clean.length < 2) {
    return { ok: false, error: 'Coloca pelo menos 2 letras no teu nome.' };
  }
  if (clean.length > 24) {
    return { ok: false, error: 'Usa até 24 caracteres no nome.' };
  }
  if (/(https?:\/\/|www\.)/i.test(clean)) {
    return { ok: false, error: 'Sem links no nome, por favor.' };
  }
  return { ok: true, value: clean };
}

function pickColorForName(nome: string): string {
  let hash = 0;
  for (let i = 0; i < nome.length; i++) {
    hash = (hash * 31 + nome.charCodeAt(i)) | 0;
  }
  return ORNAMENT_COLORS[Math.abs(hash) % ORNAMENT_COLORS.length];
}

function readLocalEntries(): TreeNameEntry[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_NAMES_KEY);
    if (!raw) return [...SEED_ENTRIES];
    const parsed = JSON.parse(raw) as TreeNameEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [...SEED_ENTRIES];
    return parsed;
  } catch {
    return [...SEED_ENTRIES];
  }
}

function saveLocalEntries(entries: TreeNameEntry[]): void {
  try {
    window.localStorage.setItem(LOCAL_NAMES_KEY, JSON.stringify(entries.slice(0, 120)));
  } catch {
    // Ignore storage quota errors
  }
}

function hasSubmittedLocally(nome: string): boolean {
  try {
    const raw = window.localStorage.getItem(LOCAL_SUBMITTED_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw) as string[];
    return Array.isArray(list) && list.includes(nome.toLowerCase());
  } catch {
    return false;
  }
}

function markSubmittedLocally(nome: string): void {
  try {
    const raw = window.localStorage.getItem(LOCAL_SUBMITTED_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const key = nome.toLowerCase();
    if (!list.includes(key)) {
      list.push(key);
      window.localStorage.setItem(LOCAL_SUBMITTED_KEY, JSON.stringify(list.slice(-20)));
    }
  } catch {
    // Ignore storage errors
  }
}

export interface FetchNamesResult {
  entries: TreeNameEntry[];
  source: 'supabase' | 'local';
}

export async function fetchTreeNames(): Promise<FetchNamesResult> {
  const client = getSupabase();
  if (!client) {
    return { entries: readLocalEntries(), source: 'local' };
  }

  try {
    const { data, error } = await client
      .from('nomes_arvore')
      .select('id, nome, mensagem, cor, criado_em')
      .eq('aprovado', true)
      .order('criado_em', { ascending: true })
      .limit(120);

    if (error || !data) {
      return { entries: readLocalEntries(), source: 'local' };
    }

    const entries = data.length > 0 ? (data as TreeNameEntry[]) : [...SEED_ENTRIES];
    saveLocalEntries(entries);
    return { entries, source: 'supabase' };
  } catch {
    return { entries: readLocalEntries(), source: 'local' };
  }
}

export interface SubmitNameResult {
  entry: TreeNameEntry;
  source: 'supabase' | 'local';
  alreadyExisted: boolean;
}

export async function submitTreeName(
  rawName: string,
  rawMessage?: string,
): Promise<SubmitNameResult> {
  const validated = validateVisitorName(rawName);
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  const nome = validated.value;
  const cor = pickColorForName(nome);
  const cleanMsg = rawMessage
    ? rawMessage.replace(/\s+/g, ' ').trim().slice(0, 80)
    : null;
  const safeMsg = cleanMsg && !/(https?:\/\/|www\.)/i.test(cleanMsg) ? cleanMsg : null;

  const localNow: TreeNameEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nome,
    mensagem: safeMsg,
    cor,
    criado_em: new Date().toISOString(),
  };

  // Prevent accidental duplicate insert from the same device + same name
  if (hasSubmittedLocally(nome)) {
    const existing = readLocalEntries().find(
      (e) => e.nome.toLowerCase() === nome.toLowerCase(),
    );
    return {
      entry: existing ?? localNow,
      source: isSupabaseConfigured() ? 'supabase' : 'local',
      alreadyExisted: true,
    };
  }

  const client = getSupabase();
  if (!client) {
    const current = readLocalEntries();
    const merged = current.some((e) => e.nome.toLowerCase() === nome.toLowerCase())
      ? current
      : [...current, localNow];
    saveLocalEntries(merged);
    markSubmittedLocally(nome);
    return { entry: localNow, source: 'local', alreadyExisted: false };
  }

  try {
    const { data, error } = await client
      .from('nomes_arvore')
      .insert({
        nome,
        mensagem: safeMsg,
        cor,
        aprovado: true,
      })
      .select('id, nome, mensagem, cor, criado_em')
      .single();

    if (error || !data) {
      // Fallback to local session so the visitor's experience never breaks
      const current = readLocalEntries();
      saveLocalEntries([...current, localNow]);
      markSubmittedLocally(nome);
      return { entry: localNow, source: 'local', alreadyExisted: false };
    }

    const inserted = data as TreeNameEntry;
    const current = readLocalEntries();
    saveLocalEntries([...current, inserted]);
    markSubmittedLocally(nome);
    return { entry: inserted, source: 'supabase', alreadyExisted: false };
  } catch {
    const current = readLocalEntries();
    saveLocalEntries([...current, localNow]);
    markSubmittedLocally(nome);
    return { entry: localNow, source: 'local', alreadyExisted: false };
  }
}

export function subscribeTreeNames(
  onNewEntry: (entry: TreeNameEntry) => void,
): () => void {
  const client = getSupabase();
  if (!client) return () => {};

  const channel: RealtimeChannel = client
    .channel('nomes-arvore-realtime')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'nomes_arvore',
      },
      (payload) => {
        const row = payload.new as (TreeNameEntry & { aprovado?: boolean }) | null;
        if (!row || row.aprovado === false || !row.nome) return;
        onNewEntry({
          id: row.id,
          nome: row.nome,
          mensagem: row.mensagem ?? null,
          cor: row.cor || '#ffd166',
          criado_em: row.criado_em || new Date().toISOString(),
        });
      },
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
