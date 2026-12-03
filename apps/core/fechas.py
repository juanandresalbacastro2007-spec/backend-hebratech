import re
from datetime import datetime

_PATRON = re.compile(r'\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{4}')


def _a_fecha(texto):
    for formato in ('%Y-%m-%d', '%d/%m/%Y', '%m/%d/%Y'):
        try:
            return datetime.strptime(texto, formato).date()
        except ValueError:
            continue
    return None


def parsear_rango(valor):
    """
    Devuelve (inicio, fin) a partir del texto del calendario doble.

    Contrato:
      - Si `valor` está vacío o es 'Sin definir' → (None, None).
      - Si el texto no contiene 2 fechas válidas  → (None, None).
      - Si la segunda fecha es anterior a la primera → (None, None).
      - En caso contrario → (date_inicio, date_fin).

    El caller DEBE comprobar que ambos no son None antes de usarlos.
    """
    if not valor or valor == 'Sin definir':
        return None, None

    fechas = [_a_fecha(t) for t in _PATRON.findall(valor)]
    fechas = [f for f in fechas if f]

    if len(fechas) < 2:
        # Con una sola fecha, inicio = fin (útil para edición rápida)
        if len(fechas) == 1:
            return fechas[0], fechas[0]
        return None, None

    inicio, fin = fechas[0], fechas[-1]
    if fin < inicio:
        return None, None

    return inicio, fin