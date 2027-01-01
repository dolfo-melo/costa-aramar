# Outdoors — proposta de progressão colecionável

**Proposta para aprovação; nenhum bloqueio de veículos ou peças foi ativado nesta atualização.**

O mundo já possui 24 outdoors destrutíveis definidos em `SMASH_BILLBOARDS`, com recompensa em dinheiro e nitro. O save já registra `smashedBillboardIds` e impede crédito repetido. O sistema de progressão pode usar esses mesmos IDs, sem criar mais um contador.

## Coleções regionais
| Coleção | Quantidade | Recompensa visual exclusiva sugerida |
|---|---:|---|
| Aramar / Autódromo / Aeroporto | 6 | Pintura urbana e adesivos de corrida |
| São Jerônimo / Serra do Jerônimo | 5 | Rodas clássicas |
| Imaculada / Sertão Norte | 5 | Kit de para-choques industrial |
| Barra dos Mangues / Delta | 5 | Neon em gradiente costeiro |
| Costa Sudoeste | 3 | Faixas e pintura estilo rally |

Cada outdoor revela uma peça da coleção. Cada coleção completa libera o item na oficina, sem equipá-lo automaticamente. Concluir todas (24/24) libera uma edição especial de veículo, com modelo-base e identidade a escolher. A edição não substitui nenhum carro de catálogo ou colecionável, inclusive o Guará Cheva.

## Marcos globais
- 4: primeiro pacote de cores.
- 8: segundo acabamento exclusivo.
- 12: novos estilos de adesivos.
- 16: segunda opção de rodas.
- 20: kit visual esportivo.
- 24: veículo em edição especial Costa de Aramar.

Para evitar excesso de recompensas, os marcos globais e as coleções são complementares e cosméticos; manter valores já previstos de dinheiro e nitro, sem bônus de potência. O catálogo normal e a progressão de clássicos/Esportivos por Veículopédia e vitórias permanecem independentes. O desbloqueio final pode permitir resgate gratuito único ou compra na concessionária, a decidir.

## Interface e dados
- Aba Outdoors no mapa / colecionáveis: total 0–24 e progresso por região; mostrar a próxima recompensa.
- Ícones de outdoors intactos e concluídos com filtro; sem poluir HUD enquanto dirige.
- Toast breve ao quebrar um outdoor e ao completar coleção; indicação de retirada na oficina/concessionária.
- Calcular progresso com conjunto de IDs válidos do catálogo, ignorando duplicatas e IDs obsoletos. Desbloqueios retroativos em saves existentes. Recompensas físicas concedidas uma única vez; persistir resgate sem reaplicar pintura.
- Evitar novos assets pesados ou efeitos de renderização; usar a infraestrutura atual de marcadores e save.

## Aceitação
Testar saves novos e antigos, IDs repetidos/inválidos, todas as coleções, cada marco e última recompensa, reinício do jogo, mapa em celular horizontal e tablet, e ausência de alterações nos requisitos de acesso existentes.
