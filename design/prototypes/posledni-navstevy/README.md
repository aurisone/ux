# Poslední návštěvy v menu (TASK-3528)

Jednosouborový klikací prototyp levého panelu v **dnešním layoutu** aplikace (ne V7/V8).
Ověřuje, jestli lékaři poznají, že mají starší návštěvy než posledních pět, a dostanou se k nim.

Otevřít: `index.html` přímo v prohlížeči, bez buildu.

## Varianty

| Varianta | Menu „Poslední návštěvy“ |
| --- | --- |
| Dnes | 5 posledních nearchivovaných (`RECENT_VISITS_COUNT = 5`) |
| A | 10 posledních + odkaz „Zobrazit vše (počet)“ na přehled Návštěvy |
| B | 5 posledních + „Zobrazit další“ (rozbalí na 10) + „Zobrazit vše (počet)“ |

Přepínač výšky okna (900 / 680 px) ukazuje, kdy spodní odkazy (Šablony, Integrace, Nápověda)
odjedou pod okraj a panel se musí scrollovat.

## Analytika

Panel vpravo vypisuje události, které by aplikace poslala. Dnes existuje jen
`Recent Visit Menu Clicked {order}`; navržené nové: `Recent Visits Show All Clicked {shown}` a
`Recent Visits Expanded` (varianta B).

## Podpoložka Návštěv

Přepínač „Jako podpoložka Návštěv“ skryje nadpis „Poslední návštěvy“ a odsadí seznam pod položku
Návštěvy s vodicí linkou vlevo (vzor shadcn `SidebarMenuSub`). Funguje se všemi variantami.

## Auto: počet podle výšky

Varianta „Auto“ zobrazí tolik posledních návštěv, kolik se vejde, aby panel nescrolloval
(spodní odkazy zůstanou vidět). Minimum jsou 3 návštěvy, pod tím už se panel scrolluje.
Přepočítá se při každé změně výšky okna (posuvník v liště prototypu). Pod seznamem je vždy
„Zobrazit vše“. Orientačně: 680 px → 6 až 7 návštěv, 900 px → 12 až 15, 1100 px → 18 až 21.
