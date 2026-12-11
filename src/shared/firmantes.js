export const FIRMANTES = {
  retro: [
    { id: 'colaborador', etiqueta: 'Firma del Colaborador', corto: 'Colaborador', campoNombre: 'agente', obligatorio: true },
    { id: 'supOperaciones', etiqueta: 'Firma del Supervisor de Operaciones', corto: 'Supervisor de operaciones', campoNombre: 'supervisor', obligatorio: false },
    { id: 'analista', etiqueta: 'Firma del Analista de Calidad', corto: 'Analista de calidad', campoNombre: 'auditor', analista: true, obligatorio: true },
    { id: 'supCalidad', etiqueta: 'Firma del Supervisor de Calidad', corto: 'Supervisor de calidad', campoNombre: 'supCalidad', obligatorio: false },
  ],
  carta: [
    { id: 'supervisor', etiqueta: 'Firma del Supervisor', corto: 'Supervisor', campoNombre: 'supervisor', obligatorio: true },
    { id: 'analista', etiqueta: 'Firma del Analista de Calidad', corto: 'Analista de calidad', campoNombre: 'analista', analista: true, obligatorio: true },
    { id: 'agente', etiqueta: 'Firma del Asociado / Agente', corto: 'Agente', campoNombre: 'asociado', obligatorio: true },
    { id: 'testigo', etiqueta: 'Testigo', corto: 'Testigo', campoNombre: 'testigo', obligatorio: false },
  ],
  acta: [
    { id: 'calidad', etiqueta: 'Área de calidad', corto: 'Área de calidad', campoNombre: 'analista', analista: true, obligatorio: true },
    { id: 'supOperaciones', etiqueta: 'Supervisor de Operaciones', corto: 'Supervisor de operaciones', campoNombre: 'supervisor', obligatorio: true },
    { id: 'agente', etiqueta: 'Agente de Operaciones', corto: 'Agente', campoNombre: 'agente', obligatorio: true },
    { id: 'talentoHumano', etiqueta: 'Talento Humano', corto: 'Talento Humano', campoNombre: 'talentoHumano', obligatorio: true },
  ],
}

export const EVALUADO = { retro: 'colaborador', carta: 'agente', acta: 'agente' }

export function firmanteDe(tipo, id) {
  return (FIRMANTES[tipo] || []).find((f) => f.id === id)
}

export function obligatorios(tipo) {
  return (FIRMANTES[tipo] || []).filter((f) => f.obligatorio)
}

export function firmasCompletas(tipo, firmas) {
  return obligatorios(tipo).every((f) => firmas && firmas[f.id])
}