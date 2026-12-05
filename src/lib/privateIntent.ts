// Detecta "abre privado" y variantes. El mensaje entero debe ser la petición:
// frases normales que solo contienen la palabra ("proyectos privados") no cuentan.
const INTENT_RE =
  /^(?:(?:abre|abrir|abreme|ir a|ve a|vete a|llevame a|llevame|entra en|entrar en|entra a|entrar a|open|go to|sudo)\s+)?(?:(?:a la|a el|al|la|el|the)\s+)?(?:(?:zona|pagina|area|seccion|panel|page|area|section|zone)\s+)?(?:privada|privado|private)(?:\s+(?:por favor|please|pls))?$/;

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
