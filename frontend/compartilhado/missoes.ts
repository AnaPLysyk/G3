export interface Missao { id: number; titulo: string; pontos: number }

export function lerMissoes(itens: string[]): Missao[] {
  return itens.slice(0,100).flatMap((linha,indice)=>{
    const partes=linha.split('|')
    const titulo=(partes[0]??'').trim()
    const bruto=(partes[1]??'').trim()
    const pontos=Number(bruto)
    return titulo&&/^\d{1,4}$/.test(bruto)&&Number.isInteger(pontos)&&pontos>=1&&pontos<=1000
      ? [{id:indice,titulo,pontos}] : []
  })
}
export function concluirMissao(missoes: Missao[], concluidas: number[], id: number): number[] {
  if(concluidas.includes(id)||!missoes.some(m=>m.id===id))return concluidas
  return [...concluidas,id]
}
export function progressoMissoes(missoes: Missao[], concluidas: number[]) {
  const feitas=missoes.filter(m=>concluidas.includes(m.id))
  return {pontos:feitas.reduce((n,m)=>n+m.pontos,0),maximo:missoes.reduce((n,m)=>n+m.pontos,0),feitas:feitas.length,total:missoes.length,conquista:missoes.length>0&&feitas.length===missoes.length}
}
