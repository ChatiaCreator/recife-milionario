# Recife Milionário — entrega de produção visual

## Arquivos de uso técnico
- `img/textures`: 8 materiais, cada um com basecolor, normal e roughness (24 WebPs de 1024×1024). Mapas procedurais originais, sem IA de imagem para garantir controle da repetição. Prévia 2×2 e medições em `manifesto-texturas.json`. Ainda não testados em Three.js.
- `prototipos-glb`: 11 modelos geométricos provisórios originais, materiais PBR sólidos, origem central no piso, Y-up, frente geral +Z. Não são o acabamento premium e não substituem automaticamente os modelos definitivos. Validado por reimportação trimesh e contagem de faces; não foi executado o validador oficial glTF nem o jogo.
- `referencias-meshy`: as referências anteriores, separadas das maquetes. Igreja provisória recortada de prancha; ponte e outros monumentos compostos precisam isolamento/revisão. Modelagem premium Meshy ainda pendente.
- `img/avatars`: oito retratos previamente produzidos, reaproveitados; não são personagens 3D riggados. CSS associa por índice (provisório; trocar por ID de skin quando a seleção existir).
- `img/cards`: três fundos vetoriais sem texto dinâmico, para HTML nativo. `data-tipo=sorte|reves|estrategica`.
- `img/effects`: cinco símbolos vetoriais; não animam por conta própria.
- `css/premium-studio.css`: estilos complementares para IDs de menu/lobby atuais, avatares, cartas e tela de vitória proposta. Não substituir `estilo.css`; integrar após conferir PR #22 e versão atual. Novas classes precisam de HTML e eventos.

## Materiais Three.js r187 (especificação, não código aplicado)
Usar loader local r187 e preservar arquitetura. Basecolor: SRGBColorSpace. Normal e roughness: NoColorSpace. RepeatWrapping nos eixos S/T, mipmaps e anisotropia limitada a 4 no celular (ou máximo suportado menor). Usar UVs e repeat por dimensão da superfície, não copiar cegamente a sugestão do manifesto. MeshStandardMaterial com metalness 0 para pedra, grama, madeira, tijolo e cerâmica. NormalScale inicial 0,3–0,6; ajustar em jogo. Água: material opaco azul-turquesa, roughness ~0,25, deslocar offset do normal lentamente, sem reflexo de tela obrigatório. Usar o normal em repetição independente. Não alterar propriedade ou estado do jogo pelo shader.

Iluminação: preenchimento HemisphereLight (céu frio e chão quente) e uma DirectionalLight quente. Intensidades iniciais 1,0 e 2,2, ajustar à exposição já existente; comparar antes/depois. Usar sombras de uma única luz, mapa 1024 mobile/2048 desktop como ponto inicial, frustum limitado à pista, desligar sombras em decoração pequena. Tone mapping consistente com renderer existente; avaliar ACESFilmic se compatível, sem trocar às cegas. Instâncias para postes e vegetação, material compartilhado. Preferir 512 nos celulares se memória/tempo de quadro medidos exigirem. 24 mapas em 1024 podem consumir dezenas de MB na GPU; carregar sob demanda, evitar todos simultaneamente em mobile. Meta 30 FPS mobile, 60 desktop, medir no aparelho.

## Composição
Manter as 40 casas livres, cenário no miolo 9×9 e fora da pista; altura interna até 1,2 casa, não esconder nomes, valores, peões e proprietário. Usar as maquetes apenas para verificar enquadramento e integração; não publicar como arte final sem aprovação. Quando houver GLBs definitivos, trocar apenas o arquivo/cadastro e preservar fallback. Conferir orientação e posição de cada modelo em cena. Não gastar créditos sem confirmação de acesso e orçamento.

## Contrato funcional (Claude)
- Cartas: renderizar conteúdo a partir das regras atuais dentro de `.studio-card`, título `.studio-card-title`, corpo `.studio-card-body`; não inventar valores de recompensa. Exibir botões fora da área de texto. Manter escolha e cronômetro existentes.
- Vitória: painel `.studio-victory`, `.studio-trophy`, `.studio-ranking`; estado over e classificação vindos do motor, nunca de valores fictícios. Botões de revanche/menu chamam funções existentes; foco no diálogo, Escape quando adequado. Eventos e animações não podem bloquear o cronômetro. `prefers-reduced-motion` deve ser respeitado no JS também.
- Efeitos: usar símbolos SVG em eventos já emitidos (moeda, obra, vitória, estrela, confete); preservar transform do JS, pointer-events:none, duração curta, não modificar saldos ou regras.
- Menu/lobby: aplicar CSS sem mudar IDs, verificar convite, entrar, reconectar, bots e salvar.

## Aceitação e ordem
1. Rever PR #22 e integrar M1–M5 segundo PR #18; não mudar regras. 2. Carregar os materiais e maquetes em branch de teste; medir antes/depois e verificar 2D/3D. 3. Produzir GLBs premium no Meshy e substituir os placeholders aprovados. 4. Integrar cartas/efeitos/menu e vitória. 5. Seleção de skins e personagens definitivos com rig em lote posterior. 6. Rodar testes relevantes, validar visual 360/390/430, desktop, 2/4/6/8, multiplayer e atualizar `?v=` antes do main.

Proveniência: texturas, maquetes e SVGs criados nesta sessão; retratos e referências são artes anteriores de ChatGPT recuperadas do pacote existente. Direitos/termos do projeto devem ser revisados antes da publicação comercial. Nenhum arquivo externo foi executado. Os arquivos deste pacote não foram enviados ao GitHub ou integrados ao jogo nesta sessão.
