# Steam Library Sync

Plugin Obsidian qui synchronise votre bibliotheque Steam (nom, tags/genres, illustration, temps de jeu) vers des notes Markdown, exploitables via la fonctionnalite **Bases** d'Obsidian (1.9+).

## Fonctionnement

Pour chaque jeu possede sur Steam, le plugin cree ou met a jour une note dans `SteamLibrary/` avec les proprietes frontmatter suivantes :

- `steam_appid` : identifiant Steam du jeu
- `steam_playtime_forever` : temps de jeu total (minutes)
- `steam_playtime_2weeks` : temps de jeu sur les 2 dernieres semaines (absent si nul)
- `steam_tags` : genres et categories Steam
- `steam_cover` : illustration du jeu, telechargee dans `SteamLibrary/covers/`
- `steam_last_synced` : date de derniere synchronisation

Seules ces proprietes sont mises a jour lors d'une resynchronisation : vos propres notes, proprietes personnalisees et contenu ajoutes dans ces fichiers sont preserves.

Un fichier `SteamLibrary/Games.base` est cree automatiquement (une seule fois) avec deux vues : un tableau trie par temps de jeu, et une vue en cartes affichant les illustrations. Il n'est jamais ecrase si vous le personnalisez.

## Configuration

Dans les parametres du plugin :

1. **Cle API Steam** : obtenez-la sur [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey) (necessite une confirmation Steam Guard).
2. **SteamID64** : identifiant numerique a 17 chiffres de votre profil. Si votre profil Steam a une URL personnalisee, vous pouvez trouver votre SteamID64 via un site comme [steamid.io](https://steamid.io).
3. Verifiez que le parametre de confidentialite **"Details du jeu"** de votre profil Steam est sur **Public** (Steam > Profil > Modifier le profil > Confidentialite), sinon la bibliotheque ne pourra pas etre recuperee.
4. Utilisez le bouton **Test connection** pour verifier votre configuration avant de lancer une synchronisation complete.

## Utilisation

- Commande **"Synchroniser la bibliotheque Steam"** (palette de commandes) pour une synchronisation manuelle.
- Option **"Synchronisation automatique au demarrage"** dans les parametres pour synchroniser a chaque ouverture d'Obsidian.

## Limitations connues

- La recuperation des tags interroge l'API store Steam avec un delai entre chaque jeu (reglable dans les parametres) afin de respecter ses limites de requetes ; une bibliotheque de plusieurs centaines de jeux peut prendre plusieurs minutes a synchroniser entierement.
- Les tags proviennent des genres/categories officiels de la fiche Steam, pas des tags communautaires votes par les joueurs.
