// Importa uma imagem do computador da pessoa e devolve um endereço data: pequeno o bastante para
// ser salvo junto com o site. SVG fica de fora de propósito: pode carregar script.
const TIPOS_ACEITOS = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const LIMITE_DE_CARACTERES = 650_000
const LIMITE_DO_ARQUIVO_GIF = 480 * 1024

function lerComoEndereco(arquivo: Blob) {
  return new Promise<string>((resolver, falhar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result))
    leitor.onerror = () => falhar(new Error('Não foi possível ler o arquivo.'))
    leitor.readAsDataURL(arquivo)
  })
}

export async function importarImagem(arquivo: File): Promise<string> {
  if (!TIPOS_ACEITOS.includes(arquivo.type)) {
    throw new Error('Use uma imagem PNG, JPG, WebP ou GIF.')
  }
  if (arquivo.type === 'image/gif') {
    // GIF animado não pode ser reduzido sem perder a animação.
    if (arquivo.size > LIMITE_DO_ARQUIVO_GIF) {
      throw new Error('Este GIF passa de 480 KB. Reduza o arquivo ou use o endereço dele em outro site.')
    }
    return lerComoEndereco(arquivo)
  }

  const bitmap = await createImageBitmap(arquivo)
  for (const [ladoMaximo, qualidade] of [[1600, 0.82], [1280, 0.72], [960, 0.65], [720, 0.55]] as const) {
    const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height))
    const tela = document.createElement('canvas')
    tela.width = Math.max(1, Math.round(bitmap.width * escala))
    tela.height = Math.max(1, Math.round(bitmap.height * escala))
    tela.getContext('2d')!.drawImage(bitmap, 0, 0, tela.width, tela.height)
    const endereco = tela.toDataURL('image/webp', qualidade)
    if (endereco.length <= LIMITE_DE_CARACTERES) {
      bitmap.close()
      return endereco
    }
  }
  bitmap.close()
  throw new Error('Esta imagem é detalhada demais para ser salva no site. Use uma menor.')
}
