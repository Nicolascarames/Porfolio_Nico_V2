// Detecta "abre privado" y variantes. El mensaje entero debe ser la petición:
// frases normales que solo contienen la palabra ("proyectos privados") no cuentan.
const VERB = String.raw`(?:abre|abrir|abreme|ir a|ve a|vete a|llevame a|llevame|entra en|entrar en|entra a|entrar a|open|go to|sudo)`;
const TARGET = String.raw`(?:(?:(?:a la|a el|al|la|el|the)\s+)?(?:(?:zona|pagina|area|seccion|panel|page|section|zone)\s+)?(?:privada|privado|private)|login|admin)`;
const PLEASE = String.raw`(?:\s+(?:por favor|please|pls))?`;
const INTENT_RE = new RegExp(
  String.raw`^(?:` +
    // comando con barra: /login, /admin, /privado, /private
    String.raw`\/(?:login|admin|privado|privada|private)` +
    // iniciar sesión / log in / sign in
    String.raw`|(?:iniciar|inicia|haz|hacer) sesion|log ?in|sign ?in` +
    // [verbo] [la] [zona] privado | login | admin
    String.raw`|(?:${VERB}\s+)?${TARGET}` +
    String.raw`)${PLEASE}$`,
);

export function isPrivateIntent(text: string): boolean {
  const s = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.,;:!¡?¿…]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return INTENT_RE.test(s);
}
