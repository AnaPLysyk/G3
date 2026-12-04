import {copiaDoComponenteComIdsNovos,idNovo,todosOsComponentes,LIMITE_DE_ELEMENTOS_POR_PAGINA,type PaginaDoSite,type ComponenteDoSite,type SecaoDoSite} from '../../compartilhado/modelo-site'
export type ReceitaDeInsercao={tipo:'elemento';receita:ComponenteDoSite}|{tipo:'secao';receita:SecaoDoSite}
export interface PedidoDeInsercao {item:ReceitaDeInsercao;quantidade:number}
export function inserirReceitasEmLote(pagina:PaginaDoSite,secaoId:string|undefined,pedidos:PedidoDeInsercao[]): {erro:string}|{pagina:PaginaDoSite;secaoId:string;componenteId:string;quantidade:number}{
 const total=pagina.secoes.reduce((n,s)=>n+todosOsComponentes(s.componentes).length,0)
 let elementos=0,secoes=0,raizes=0
 for(const {item,quantidade:q} of pedidos){
  if(!Number.isInteger(q)||q<1||q>300)return {erro:'Quantidade inválida.'} as const
  if(item.tipo==='elemento'){elementos+=todosOsComponentes([item.receita]).length*q;raizes+=q}
  else {elementos+=todosOsComponentes(item.receita.componentes).length*q;secoes+=q;if(item.receita.componentes.length>100)return {erro:'Modelo excede o limite da seção.'} as const}
 }
 const destino=pagina.secoes.find(s=>s.id===secaoId)
 if(!pedidos.length)return {erro:'Selecione pelo menos um item.'} as const
 if(total+elementos>LIMITE_DE_ELEMENTOS_POR_PAGINA||(destino?.componentes.length??0)+raizes>100||pagina.secoes.length+secoes+(raizes&&!destino?1:0)>100)return {erro:'A seleção ultrapassa os limites da página ou da seção. Reduza a quantidade ou escolha outra página.'} as const
 const novas:SecaoDoSite[]=[],novos:ComponenteDoSite[]=[]
 for(const {item,quantidade} of pedidos)for(let i=0;i<quantidade;i++){
  if(item.tipo==='elemento')novos.push(copiaDoComponenteComIdsNovos(item.receita))
  else {const original=structuredClone(item.receita);novas.push({...original,id:idNovo('secao'),componentes:original.componentes.map(copiaDoComponenteComIdsNovos)})}
 }
 let alvo=destino?.id
 if(novos.length&&!alvo){alvo=idNovo('secao');novas.unshift({id:alvo,titulo:'Nova seção',visivel:true,componentes:novos})}
 const existentes=pagina.secoes.map(s=>s.id===alvo&&novos.length?{...s,componentes:[...s.componentes,...novos]}:s)
 return {pagina:{...pagina,secoes:[...existentes,...novas]},secaoId:novos.length?(alvo??''):(novas[0]?.id??alvo??''),componenteId:novos[0]?.id??'',quantidade:pedidos.reduce((n,p)=>n+p.quantidade,0)} as const
}
