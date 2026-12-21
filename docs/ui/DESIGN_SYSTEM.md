# Design system PronoSafe

[Pilote Matchs, thème et captures comparatives](MATCHS.md)

La page pilote est accessible par `/#bilan-pronos`. La référence graphique est la refonte BET-450, avec le bleu nuit, le vert menthe et les polices locales.

| Chromium        | Avant                          | Après                          |
| --------------- | ------------------------------ | ------------------------------ |
| 360 px, clair   | [Mobile](bilan/avant-360.png)  | [Mobile](bilan/apres-360.png)  |
| 1280 px, sombre | [Bureau](bilan/avant-1280.png) | [Bureau](bilan/apres-1280.png) |

Les captures utilisent les mêmes données locales, avec réduction des animations et refus de la mesure d’audience. Les résultats peuvent varier lors d’une nouvelle consultation.

## Modifier le thème

Conserver la cascade existante. `styles.css` fournit les bases et les valeurs de repli, `styles/details.css` les détails de match, `styles/components.css` les modules et `style.css` le thème final. Modifier les deux blocs initiaux de ce dernier fichier pour les pages qui le chargent. Les anciennes règles spécialisées restent à migrer au fil des validations.

- Utiliser `--surface`, `--surface-2`, `--text` et `--muted` pour les panneaux. Associer `--accent` à `--on-accent` pour les aplats et réserver `--accent-text` aux liens et textes. Vérifier les surcharges de `:root.light` et le bandeau sombre de l’accueil.
- Employer Inter via `--numeric` pour les chiffres et le corps, Plus Jakarta Sans via `--display` pour les titres. Les tailles courante et secondaire suivent la taille racine du navigateur.
- Espacer avec `--space-1` à `--space-4` et `--space-6` en multiples de 4 px. Réutiliser `--page-width`, `--reading-width`, `--page-gutter` et `--panel-padding`.
- Utiliser `--radius-control`, `--radius-sm` et `--radius` pour les rayons de 8, 12 et 14 px. Conserver les pastilles pour les filtres défilants.
- Préserver les états natifs, le focus visible et les attributs ARIA existants. Utiliser `--motion-fast` et `--motion-panel` sous la condition de mouvement autorisé.
- Regrouper les adaptations du bilan à la fin de `style.css`. Le rendu mobile est la base. À 768 px les cinq indicateurs tiennent sur une ligne. À 1024 px les filtres natifs passent sur six colonnes. Les filtres enrichis restent défilants. Les requêtes média CSS natives exigent des seuils littéraux, sans `var()`.

## Recette

Vérifier le bilan à 320, 360, 768 et 1280 px, la navigation au clavier, la période sélectionnée, les filtres ouverts, la courbe et le journal. Contrôler les deux thèmes et la réduction des animations. Actualiser le paramètre de cache de la feuille dans les trois pages HTML à chaque livraison.
