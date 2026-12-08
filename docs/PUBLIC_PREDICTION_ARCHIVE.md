# Intégrité du bilan public

Le bilan et ses graphiques « Pronostics du site » lisent l’archive JSON publiée. Les pronostics calculés depuis le calendrier dans le navigateur, les entrées synchronisées avec un compte et les paris personnels ne contribuent pas à ce bilan. La vue analytique « Mes paris » reste disponible.

## Garanties observées

- [La sélection](../src/model/selection-snapshot.js) peut être recalculée avant le coup d’envoi. Quand le match débute, est terminé ou annulé, le pipeline conserve la sélection précédente si elle existe.
- [Le règlement](../scripts/update-results.mjs) s’appuie sur les scores ESPN et les règles de marché. Il réutilise la sélection et saute les identifiants déjà présents dans l’archive. Les entrées sont republiées dans Git et le workflow de scores partage le groupe de concurrence de la publication Pages.
- L’archive conserve le jour du match et, quand disponibles, l’heure du coup d’envoi, la dernière date de capture et la version du modèle. La date de capture ne prouve pas l’heure de première publication. La date précise de règlement est absente.
- Git permet de comparer les révisions, mais le fichier peut être réécrit par un acteur disposant d’un accès privilégié. Le script assimile aussi actuellement une erreur de lecture ou de décodage de l’archive à une archive vide, ce qui pourrait entraîner une perte en cas de réécriture. La période publique commence le 1er novembre 2026.

Sur les 30 révisions les plus récentes du fichier examinées au 8 décembre 2026, une seule a modifié des entrées déjà présentes. La révision `2c67b801` a ajouté les champs de provenance des cotes sur 362 entrées et conservé leurs résultats. Ce contrôle porte sur l’historique Git disponible.

## Historisation proposée, à valider avant migration

1. Créer un journal de captures côté serveur contenant l’identifiant du match, l’heure du coup d’envoi, le marché, la probabilité, la cote, sa provenance, la version du modèle et un horodatage attribué par le serveur. Conserver les révisions d’avant-match et sélectionner la dernière capture éligible. Bloquer les insertions après le coup d’envoi ainsi que les mises à jour et suppressions des captures par les rôles métier.
2. Ajouter un journal des règlements lié à la capture, avec score, statut, source, heure d’enregistrement serveur et identifiant de déduplication. Inscrire les corrections par de nouveaux événements motivés et conserver les résultats précédents.
3. Définir les contraintes d’unicité, les politiques RLS et les droits d’écriture du pipeline. Exporter le bilan depuis les journaux côté serveur vers le JSON public existant. Conserver séparément les archives antérieures avec leurs champs manquants et comparer les sorties sur une période de validation avant de changer de source.

Ces migrations restent à concevoir et à valider avant toute application. Un accès administrateur à la base conserverait des pouvoirs de modification. Une preuve externe horodatée des exports serait nécessaire pour rendre leurs réécritures détectables indépendamment.
