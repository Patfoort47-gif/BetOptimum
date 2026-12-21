# PronoSafe — calendrier compact

La feuille `styles/design-system.css` est chargée après les styles historiques et figure dans le manifeste hors ligne. La palette commune est appliquée aux vues de l’application. La présentation en liste suit la classe active du bouton Matchs. Pronostics conserve ses cartes dépliées et son ordre propre. Vérifier les dialogues ouverts depuis chaque destination. Sans prise en charge de l’imbrication CSS ou de `:has()`, les styles antérieurs restent disponibles.

## Choisir une variable

| Usage | Variables |
| --- | --- |
| Fond, cartes et surfaces secondaires | `--bg`, `--surface`, `--surface-2`, `--surface-3` |
| Texte et légendes | `--text`, `--muted` |
| Action et texte associé | `--accent`, `--on-accent`, `--action-hover` |
| Sélection et focus | `--accent-soft`, `--accent-text`, `--navigation-indicator`, `--focus-ring` |
| Résultats, alertes et erreurs | `--gain`, `--danger`, `--warn`, `--feedback-error` |
| Séries graphiques | `--chart-primary`, `--chart-comparison`, `--viz-grid` |

Conserver le signe, le libellé et la valeur pour chaque résultat. Le thème sombre est la base et la classe existante `.light` remplace les couleurs. Utiliser les variables du thème pour chaque nouveau composant.

## Dimensions communes

Les valeurs communes restent dans `style.css` pour éviter de les dupliquer. Inter pour le corps et les chiffres, Plus Jakarta Sans pour les titres. Utiliser `--body-size` (1 rem), `--secondary-size` (0,875 rem), `--space-1` à `--space-4` et `--space-6` (4 à 24 px), `--page-width`, `--reading-width` et `--page-gutter`. Les contrôles utilisent `--control-height` et `--radius-control`, les panneaux `--radius-sm` ou `--radius`, les séparations `--border` et les dialogues `--shadow-dialog`.

Grouper les adaptations du pilote en fin de feuille autour du seuil de 768 px. CSS natif ne permet pas de substituer une variable dans une condition de média. Conserver les règles de réduction du mouvement après les transitions de 150 et 180 ms.

## Recette

Sur téléphone et ordinateur, vérifier les deux thèmes, le jour actif, la recherche sans résultat, les filtres, la fiche de match, le ticket, la navigation au clavier et le retour depuis Bilan. Vérifier également la bannière de consentement avant tout choix et le rendu avec réduction des animations. Comparer les autres destinations avant toute extension.

## Calendrier

La loupe révèle les champs existants de recherche, de compétition et de statut. Les raccourcis réutilisent ces mêmes filtres. L’étoile agit sur la compétition. Les favoris d’équipe restent disponibles dans le détail. Les maillots sont des pictogrammes indicatifs avec deux teintes de repli, pas des tenues officielles.

Vérifier le passage Matchs → Pronostics → Matchs, une journée chargée, les scores terminés et la vue sept jours. Ouvrir une ligne, consulter les statistiques et revenir au même match. Tester les onglets au clavier et les cinq dates visibles sur mobile.

## Captures Chromium du premier pilote

Les deux versions utilisent les mêmes données locales et un refus de la mesure d’audience. La feuille pilote est désactivée pour la référence.

| Largeur et thème | Avant | Après |
| --- | --- | --- |
| 390 px clair | [Avant](matchs/avantlight390.webp) | [Après](matchs/apreslight390.webp) |
| 390 px sombre | [Avant](matchs/avantdark390.webp) | [Après](matchs/apresdark390.webp) |
| 1 440 px clair | [Avant](matchs/avantlight1440.webp) | [Après](matchs/apreslight1440.webp) |
| 1 440 px sombre | [Avant](matchs/avantdark1440.webp) | [Après](matchs/apresdark1440.webp) |

## Calendrier compact en conditions de test

Les rencontres proviennent du calendrier local. Les captures utilisent la réduction des animations et le refus de la mesure d’audience. Le samedi illustre une journée plus chargée après ajout de la Premier League aux favoris.

- [Matchs du jour](matchs/jour.webp) · [Détail déplié](matchs/ouvert.webp) · [Recherche](matchs/loupe.webp)
- [Samedi en clair](matchs/samedi.webp) · [Samedi en sombre](matchs/nuit.webp) · [Ordinateur](matchs/large.webp)
