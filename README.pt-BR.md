# Attack Planner

*[Read in English](README.md)*

Planejador de ataques para o **Tribal Wars**. Você escolhe as aldeias de origem, as tropas são preenchidas a partir do jogo, e você informa o alvo e o horário de chegada. O script mostra quando cada aldeia precisa sair, com um cronômetro. **Na hora, você clica no link da linha, a praça de reunião abre preenchida, e você mesmo clica em Atacar e Confirmar.** Nada é enviado sozinho.

> **Situação:** em desenvolvimento. Ainda não está na Biblioteca de Scripts. Nome provisório.

## Sumário

- [O que o script faz e o que não faz](#o-que-o-script-faz-e-o-que-não-faz)
- [Instalação](#instalação)
- [Uso rápido](#uso-rápido)
- [O painel, parte por parte](#o-painel-parte-por-parte)
  - [Próxima saída](#próxima-saída)
  - [Alvo e horário de chegada](#alvo-e-horário-de-chegada)
  - [Aldeias e tropas](#aldeias-e-tropas)
  - [Plano](#plano)
  - [Cronômetro e avisos](#cronômetro-e-avisos)
- [Como o cálculo funciona](#como-o-cálculo-funciona)
- [Jogo limpo](#jogo-limpo)
- [Idiomas](#idiomas)
- [Problemas comuns](#problemas-comuns)
- [Desenvolvimento](#desenvolvimento)

## O que o script faz e o que não faz

**Faz:**
- Lê as tropas em casa de **todas as aldeias** de um grupo, inclusive quando elas ocupam várias páginas.
- Calcula o horário de saída de cada aldeia para que todos os ataques cheguem no horário escolhido.
- Mostra o plano ordenado pela saída, com um cronômetro por linha e a próxima saída no topo.
- Avisa quando uma saída está perto, no painel e no título da aba.
- Abre a praça de reunião preenchida quando você clica no link da linha.

**Não faz:**
- Não envia nada sozinho. Você clica em **Atacar** e **Confirmar** na tela do jogo.
- Não clica, não abre a praça de reunião, não abre abas e não recarrega a página por conta própria.
- Não tem botão de "enviar todos". Um clique abre uma praça de reunião.
- Não usa Pontos Premium.
- Não toca sons.

**Requisito:** para ler as tropas de várias aldeias, o script usa a **visualização de Tropas**, que exige **Conta Premium**. Sem ela, só a aldeia atual aparece e você digita as tropas dela.

## Instalação

**Nos mundos normais:** instale pela **Biblioteca de Scripts** do jogo depois que ele for aprovado. Os scripts da Biblioteca ficam hospedados no próprio jogo, e scripts hospedados fora dela não são aceitos.

**Para testar no mundo beta (ZZ1, `zz1.tribalwars.works`):** até a aprovação, dá para carregar pelo CDN na barra de acesso rápido:

1. No jogo, abra a configuração da **barra de acesso rápido** e adicione um item.
2. Preencha os campos:
   - **Nome:** `Attack Planner`, ou o nome que você quiser.
   - **URL alvo:**
     ```
     javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/attack-planner@main/script.js');
     ```
   - **Imagem:** pode deixar vazio.
   - **Abrir em nova aba/janela:** deixe **desmarcado**.
3. Salve.

**Versão fixa (sem cache):** o `@main` pode ficar em cache por até 12 horas. Para usar sempre uma versão exata, troque `@main` pelo hash de um commit ou por uma tag de versão (`@v1.0.0`). Esses links nunca mudam de conteúdo.

**Regras do jogo:** nos mundos normais, use apenas scripts aprovados na Biblioteca de Scripts. O link do CDN acima serve só para testar no servidor beta.

## Uso rápido

1. Clique no item da barra de acesso rápido. O painel abre no topo da página. Se você estiver na página de informações da aldeia alvo, o alvo já vem preenchido.
2. Informe a coordenada do alvo e o **horário de chegada** (horário do servidor).
3. Confira as aldeias e as tropas. Use **Full ofensivo**, **Full defensivo** ou **Tudo**, ou marque você mesmo as caixas das unidades. Para mandar menos tropas de uma aldeia, mude os números na linha dela.
4. Clique em **Calcular**. O plano aparece. Nada foi enviado.
5. Quando o cronômetro de uma aldeia chegar a zero, clique em **Abrir praça de reunião** na linha dela e depois em **Atacar** e **Confirmar** no jogo.

## O painel, parte por parte

### Próxima saída

No topo do painel: a próxima aldeia que precisa sair, com um cronômetro grande e o horário de saída.

### Alvo e horário de chegada

- **Alvo:** coordenada `xxx|yyy`. Vem preenchida quando o script roda na página de informações da aldeia alvo.
- **Chegada:** data e hora no **horário do servidor**. Os milissegundos são opcionais.
- Uma coordenada ou data errada mostra um erro embaixo do campo, e o plano não é montado.

### Aldeias e tropas

Uma linha por aldeia do grupo selecionado, com uma caixa para incluir ou excluir a aldeia e um campo por unidade, já preenchido com as tropas em casa. Você pode mudar qualquer número.

Os atalhos preenchem **todas** as aldeias de uma vez:

| Atalho | Unidades |
|---|---|
| **Full ofensivo** | Bárbaro, Explorador, Cavalaria leve, Arqueiro a cavalo, Aríete, Catapulta |
| **Full defensivo** | Lanceiro, Espadachim, Arqueiro, Cavalaria pesada |
| **Tudo** | Todas as unidades |

Para escolher outras unidades, marque ou desmarque as caixas embaixo dos ícones das unidades. Aí nenhum atalho fica destacado, porque a seleção é sua.

- Cada linha começa com **todas as tropas em casa**, porque o normal é mandar tudo. Para mandar menos de uma aldeia, digite outros números na linha dela.
- **Os atalhos e Recarregar tropas refazem os números das linhas.** Clicar num atalho ou em **Recarregar tropas** volta todas as linhas para as tropas em casa, e marcar ou desmarcar uma unidade faz o mesmo naquela coluna. O que você digitou ali se perde, então ajuste os números por último.
- Com muitas aldeias, a tabela rola dentro de uma caixa (cerca de 400 px de altura), e os ícones e as caixas das unidades ficam visíveis no topo.
- **Com aríete ou catapulta, o ataque sai mais cedo.** O **Full ofensivo** e o **Tudo** incluem essas unidades, então a aldeia inteira anda na velocidade do aríete. Para mandar só as tropas rápidas, desmarque as caixas do aríete e da catapulta ou planeje à parte.
- Arqueiros e arqueiros a cavalo só aparecem nos mundos que têm essas unidades.
- A milícia não ataca, então não aparece na lista.

**Paladino e nobres: quem decide é você.** Eles têm duas caixas próprias, **Enviar paladino** e **Enviar nobres**:

- Marcada: o paladino e os nobres que a aldeia tem em casa entram no ataque e aparecem preenchidos na praça de reunião. Desmarcada: ficam em casa.
- Os atalhos nunca mudam essas duas caixas. Só o seu clique muda.
- Elas começam **desmarcadas**, para ninguém mandar sem querer na primeira vez. Depois, a sua escolha fica salva como as outras configurações.
- Para deixar alguns em casa (por exemplo, um nobre), mude o número na linha da aldeia.
- **Com nobre, o ataque sai bem mais cedo:** o nobre é a unidade mais lenta, então o tempo de viagem dessa aldeia segue a velocidade dele. O mesmo vale para o paladino quando ele é a unidade mais lenta.

### Plano

Montado quando você clica em **Calcular**. Ordenado pelo horário de saída:

| Coluna | Significado |
|---|---|
| Aldeia | Aldeia de origem. |
| Tropas | O que vai ser enviado. |
| Unidade mais lenta | A unidade que define a velocidade. |
| Tempo de viagem | Quanto tempo o ataque leva para chegar. |
| Saída | Horário do servidor em que você precisa enviar. |
| Cronômetro | Tempo que falta até a saída. |
| Abrir praça de reunião | Abre a praça de reunião dessa aldeia, preenchida com o alvo e as tropas. |

- **Perdida:** uma saída que já passou fica marcada como perdida. Ela não chega mais no horário.
- **Saídas próximas:** quando duas saídas ficam a poucos segundos uma da outra, um aviso pede para você abrir as abas antes.
- Se você mudar qualquer coisa depois de calcular, o plano some até você clicar em **Calcular** de novo.

### Cronômetro e avisos

- **30 segundos** antes de uma saída, a linha fica destacada e aparece um aviso no painel e no título da aba. É a hora de abrir a praça de reunião, conferir as tropas, clicar em **Atacar** e esperar na tela de confirmação.
- Na hora da saída, o aviso diz que é hora de sair.
- Os avisos **só informam**. Eles nunca clicam, abrem ou enviam nada. Sem som.
- A aba precisa ficar aberta para o cronômetro funcionar.

## Como o cálculo funciona

Para cada aldeia incluída:

1. **Tropas a enviar** = os números da linha, só para as unidades marcadas.
2. **Unidade mais lenta:** a unidade com tropas cuja velocidade (minutos por campo) é a maior. Com nobre, é sempre o nobre. Com aríete ou catapulta (e sem nobre), é o aríete ou a catapulta.
3. **Distância** = `sqrt(dx² + dy²)` entre a aldeia e o alvo.
4. **Tempo de viagem** = distância × minutos por campo da unidade mais lenta, arredondado para segundos inteiros.
5. **Saída** = chegada − tempo de viagem.

As velocidades das unidades vêm dos dados do mundo, então o cálculo funciona em qualquer velocidade de mundo. O relógio usado é o do servidor.

## Jogo limpo

- Todo ataque é enviado por você, na tela do jogo. Nenhum timer, loop ou evento envia, clica, abre ou recarrega nada.
- Um clique abre uma praça de reunião preenchida.
- As requisições ao jogo têm pelo menos **200 ms** entre si (no máximo 5 por segundo). Os dados do mundo são pedidos no máximo uma vez por hora e ficam em cache.
- Sem bibliotecas ou arquivos externos.
- As configurações ficam só no seu navegador (`localStorage`, chave `attackPlanner_v1`).

## Idiomas

| Idioma | Código |
|---|---|
| Português (Brasil) | `pt-BR` |
| English | `en` |

O idioma é escolhido assim:
1. a sua escolha no seletor **Idioma** do painel, se você fez uma (ela fica salva);
2. senão, português no servidor brasileiro (endereço terminado em `.com.br`);
3. senão, inglês, em todos os outros servidores, inclusive no mundo beta ZZ1.

Você pode trocar o idioma a qualquer momento no seletor **Idioma**, no topo do painel.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| O painel não abre | Confira se o item da barra de acesso rápido tem o link completo, começa com `javascript:` e está com **Abrir em nova aba/janela** desmarcado. Abra o Console (F12) e procure mensagens que começam com `[Attack Planner]`. |
| As tropas não são carregadas | Para ler as tropas de várias aldeias, o script usa a **visualização de Tropas**, que exige **Conta Premium**. Sem ela, só a aldeia atual aparece: digite as tropas dela na linha. Se você tem Premium, confira se o grupo selecionado tem aldeias. |
| O cronômetro parou ou atrasou | A aba precisa ficar aberta para o navegador rodar o cronômetro. Alguns navegadores deixam os timers mais lentos em abas em segundo plano. Clique na aba para voltar a ela; o cronômetro sempre segue o relógio do servidor, então ele se acerta. |
| A praça de reunião não abriu preenchida | Confira se a coordenada do alvo está certa e se a aldeia tem tropas na linha. Se o jogo mudou o endereço da praça de reunião, abra uma issue com o servidor e o mundo. |
| O horário de chegada não bate com a praça de reunião | Compare a chegada mostrada na tela de confirmação da praça de reunião com a do plano. Uma diferença de até um segundo pode vir do arredondamento. Uma diferença maior indica uma velocidade que o script não conhece (por exemplo, itens do paladino): abra uma issue com os dois horários, as unidades e as coordenadas. |
| Uma saída aparece como **Perdida** | O horário de saída já passou, então essa aldeia não chega mais no horário. Mude o horário de chegada ou exclua a aldeia. |
| O link antigo continua carregando a versão anterior | O `@main` fica em cache. Use o link com o hash do commit ou com a tag de versão. |

## Desenvolvimento

Veja o [`CLAUDE.md`](CLAUDE.md) para a especificação completa, as regras e a lista de testes.
