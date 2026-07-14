# Steam Library Sync

Plugin Obsidian qui synchronise votre bibliotheque Steam (nom, tags, illustration, temps de jeu) vers des notes Markdown, exploitables via la fonctionnalite **Bases** d'Obsidian (1.9+).

## Fonctionnement

Pour chaque jeu possede sur Steam, le plugin cree ou met a jour une note dans `SteamLibrary/` avec les proprietes frontmatter suivantes :

- `steam_appid` : identifiant Steam du jeu
- `steam_playtime_forever` : temps de jeu total (minutes)
- `steam_playtime_2weeks` : temps de jeu sur les 2 dernieres semaines (absent si nul)
- `steam_tags` : tags communautaires Steam (les memes que ceux affiches sur la fiche du jeu)
- `steam_cover` : illustration portrait du jeu, telechargee dans `SteamLibrary/covers/`
- `steam_last_synced` : date de derniere synchronisation

Seules ces proprietes sont mises a jour lors d'une resynchronisation : vos propres notes, proprietes personnalisees et contenu ajoutes dans ces fichiers sont preserves. Les jeux qui ne sont pas reellement des jeux (DLC, bandes originales, outils...) sont ignores automatiquement.

Un fichier `SteamLibrary/Games.base` est cree automatiquement (une seule fois) avec deux vues : un tableau trie par temps de jeu (colonne "Temps de jeu" au format `XXXh YYm`), et une vue en cartes affichant les illustrations. Il n'est jamais ecrase si vous le personnalisez.

## Configuration

Le plugin propose deux **modes d'authentification**, au choix dans ses parametres :

### Mode "Cle API" (profil public)

A utiliser si votre profil Steam peut rester public. Le plus simple et le plus robuste (API officielle Valve).

1. **Cle API Steam** : obtenez-la sur [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey) (necessite une confirmation Steam Guard).
2. **SteamID64** : identifiant numerique a 17 chiffres de votre profil. Si votre profil Steam a une URL personnalisee, vous pouvez trouver votre SteamID64 via un site comme [steamid.io](https://steamid.io).
3. Verifiez que le parametre de confidentialite **"Details du jeu"** de votre profil Steam est sur **Public** (Steam > Profil > Modifier le profil > Confidentialite), sinon la bibliotheque ne pourra pas etre recuperee.
4. **Inclure les jeux gratuits joues** : inclut les jeux free-to-play dans la synchronisation (active par defaut).
5. Utilisez le bouton **Test connection** pour verifier votre cle API et votre SteamID64 avant de lancer une synchronisation complete.

### Mode "Connexion Steam" (profil prive)

A utiliser si vous voulez garder votre profil Steam prive pour le grand public tout en synchronisant votre propre bibliotheque. Necessite la version bureau d'Obsidian (`isDesktopOnly`).

1. Selectionnez **"Connexion Steam (profil prive)"** dans le menu deroulant "Mode d'authentification".
2. Cliquez sur **"Se connecter a Steam"** : une fenetre de connexion Steam s'ouvre (identique a votre navigateur habituel, avec Steam Guard). Une fois connecte, la fenetre se ferme automatiquement et le statut affiche "Connecte en tant que {SteamID64}".
3. Utilisez le bouton **"Tester"** pour verifier que la connexion permet bien de recuperer votre bibliotheque.
4. **"Se deconnecter"** efface le cookie enregistre par le plugin (n'affecte pas votre session Steam dans un navigateur).

**Note de securite** : ce mode enregistre un cookie de session Steam (`steamLoginSecure`) en clair dans les donnees du plugin, avec le meme niveau de sensibilite qu'une cle API deja stockee ainsi. Ne l'utilisez pas sur un appareil partage ou non fiable. Ce cookie expire de temps en temps (reconnexion Steam ailleurs, expiration naturelle) ; en cas d'echec de synchronisation, reconnectez-vous simplement via le bouton.

### Options communes

- **Synchronisation automatique au demarrage** : lance une synchronisation a chaque ouverture d'Obsidian (desactive par defaut).
- **Telecharger les illustrations** : telecharge la jaquette de chaque jeu dans le vault (active par defaut).

## Commandes

- **Synchroniser la bibliotheque Steam** : lance une synchronisation complete (recuperation de la bibliotheque, tags, illustrations, ecriture des notes). Affiche une notification de progression puis un resume (nouveaux jeux, mises a jour, echecs eventuels).
- **Retelecharger la cover du jeu actif** : ne s'affiche dans la palette de commandes que lorsque la note active est un jeu synchronise (propriete `steam_appid` presente). Force le retelechargement de l'illustration pour ce jeu uniquement, utile si l'image manque ou est incorrecte.

## Utilisation

- Lancez la commande **"Synchroniser la bibliotheque Steam"** pour une synchronisation manuelle.
- Activez l'option **"Synchronisation automatique au demarrage"** dans les parametres pour synchroniser a chaque ouverture d'Obsidian.

## Limitations connues

- Les illustrations sont telechargees avec un leger delai entre chaque jeu (200 ms) pour ne pas surcharger le CDN Steam ; c'est l'etape la plus longue d'une synchronisation complete (de l'ordre de la minute pour quelques centaines de jeux).
- Certains jeux tres recents ou peu courants n'ont pas d'illustration portrait disponible ; le plugin utilise alors l'image d'en-tete du jeu (format paysage) a la place, ou aucune image si rien n'est disponible.
- La recuperation des tags et des illustrations utilise `IStoreBrowseService`, une API interne de la boutique Steam (non documentee officiellement mais utilisee par le site Steam lui-meme). Elle pourrait evoluer sans preavis de la part de Valve.
- Le mode "Connexion Steam" lit la page communautaire du profil (elle-meme une application React), ce qui est encore plus susceptible d'evoluer sans preavis que l'API boutique. Le plugin gere deux formats de page differents en repli l'un de l'autre, mais un changement futur de Steam pourrait necessiter une mise a jour du plugin.
- Le mode "Connexion Steam" impose `isDesktopOnly: true` (necessite une fenetre de connexion Electron) : le plugin entier n'est plus disponible sur Obsidian mobile, meme en mode "Cle API".
