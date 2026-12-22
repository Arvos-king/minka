import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { PlusIcon } from '../../components/icons.jsx';
import { PeopleSheet } from '../../components/PeopleSheet.jsx';
import { couleurPersonne, usePeople } from '../../lib/people.js';
import { T as SOCLE } from '../../textes.js';
import { AccueilTaches } from './components/AccueilTaches.jsx';
import { AjoutRapide } from './components/AjoutRapide.jsx';
import { BarreAnnulation } from './components/BarreAnnulation.jsx';
import { ListSheet } from './components/ListSheet.jsx';
import { SansListeSheet } from './components/SansListeSheet.jsx';
import { TaskSheet } from './components/TaskSheet.jsx';
import { VueTaches } from './components/VueTaches.jsx';
import { T } from './textes.js';
import { useRappels } from './useRappels.js';
import { useTasks } from './useTasks.js';
import { adresseVue, lireVue, valeursInitiales } from './vues.js';

export function TasksPage() {
  const {
    tasks,
    lists,
    status,
    error,
    dismissError,
    geste,
    oublierGeste,
    refresh,
    toggleTask,
    toggleSubtask,
    postponeTask,
    flagTask,
    addTask,
    reorderTasks,
    saveTask,
    removeTask,
    purgeCompleted,
    saveList,
    removeList,
    moveUnlisted,
    removeUnlisted,
  } = useTasks();
  const { people, addPerson, renamePerson, removePerson } = usePeople();
  const rappels = useRappels();

  // La vue ouverte est dans l'adresse — voir `vues.js`. `null` = l'accueil.
  const [parametres] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const vue = lireVue(parametres);

  const [saisie, setSaisie] = useState(null); // une tâche ; sans `id`, une nouvelle
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  // {} = nouvelle liste ; `accueille` : elle reçoit les tâches sans liste.
  const [reglageListe, setReglageListe] = useState(null);
  const [reglageSansListe, setReglageSansListe] = useState(false);
  const [gestionMembres, setGestionMembres] = useState(false);
  const [filtre, setFiltre] = useState(null); // null = tout le monde

  const visibles = filtre === null ? tasks : tasks.filter((t) => t.assigneeId === filtre);

  /** Par l'historique si l'on vient de l'accueil, pour ne pas l'empiler. */
  function revenir() {
    if (location.key === 'default') navigate(location.pathname, { replace: true });
    else navigate(-1);
  }

  // La liste a pu être supprimée, ici ou par l'autre : il n'y a plus rien à voir.
  const listeDisparue =
    status === 'ready' &&
    vue?.type === 'liste' &&
    vue.id !== null &&
    !lists.some((liste) => liste.id === vue.id);

  useEffect(() => {
    if (listeDisparue) navigate(location.pathname, { replace: true });
  }, [listeDisparue, navigate, location.pathname]);

  return (
    // Plus de place en bas quand la barre d'ajout y est, plus haute que le bouton.
    <div className={ajoutOuvert ? 'pb-36' : 'pb-24'}>
      {error && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3">
          <p className="flex-1 text-sm text-danger">{error}</p>
          <button type="button" onClick={dismissError} className="text-sm font-medium text-danger underline">
            {SOCLE.commun.fermer}
          </button>
        </div>
      )}

      {/* Filtre par personne, qui sert aussi de légende et d'accès à la
          gestion des membres — comme dans le calendrier. Il vaut pour
          l'accueil comme pour les vues : les nombres des tuiles le suivent. */}
      {people.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFiltre(null)}
            aria-pressed={filtre === null}
            className={[
              'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
              filtre === null ? 'bg-sand-900 text-fond' : 'bg-surface text-sand-600 ring-1 ring-sand-300',
            ].join(' ')}
          >
            {SOCLE.commun.tout}
          </button>

          {people.map((personne) => {
            const actif = filtre === personne.id;
            const couleur = couleurPersonne(personne.id);
            return (
              <button
                key={personne.id}
                type="button"
                onClick={() => setFiltre(actif ? null : personne.id)}
                aria-pressed={actif}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                  actif ? `${couleur.fond} ${couleur.texte} ring-1 ${couleur.bordure}` : 'bg-surface text-sand-600 ring-1 ring-sand-300',
                ].join(' ')}
              >
                <span className={`size-2 rounded-full ${couleur.pastille}`} aria-hidden="true" />
                {personne.displayName}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setGestionMembres(true)}
            className="ml-auto text-sm font-medium text-accent"
          >
            {SOCLE.commun.gerer}
          </button>
        </div>
      )}

      {status === 'loading' && <p className="py-10 text-center text-sm text-sand-500">{SOCLE.chargement}</p>}

      {status === 'ready' && vue === null && (
        <AccueilTaches
          tasks={visibles}
          lists={lists}
          rappels={rappels}
          onOuvrir={(choisie) => navigate(adresseVue(choisie))}
          onNouvelleListe={() => setReglageListe({})}
        />
      )}

      {status === 'ready' && vue !== null && !listeDisparue && (
        <VueTaches
          // Une vue neuve à chaque changement : la section « Faites » dépliée
          // dans l'une n'a pas à l'être dans la suivante.
          key={adresseVue(vue)}
          vue={vue}
          tasks={visibles}
          lists={lists}
          people={people}
          filtree={filtre !== null}
          onRetour={revenir}
          onModifierListe={setReglageListe}
          onModifierSansListe={() => setReglageSansListe(true)}
          onToggle={toggleTask}
          onToggleSubtask={toggleSubtask}
          onEdit={setSaisie}
          onPostpone={postponeTask}
          onFlag={flagTask}
          onDelete={(task) => removeTask(task.id)}
          onReorder={(ids) => reorderTasks(vue.id, ids)}
          onPurger={() => purgeCompleted(vue, filtre)}
        />
      )}

      {geste && <BarreAnnulation geste={geste} relevee={ajoutOuvert} onFermer={oublierGeste} />}

      {ajoutOuvert ? (
        <AjoutRapide
          // Changer de vue ou de personne change ce qu'on préremplit.
          key={`${vue ? adresseVue(vue) : ''}|${filtre}`}
          valeurs={valeursInitiales(vue, filtre)}
          onAjouter={addTask}
          onDetails={(task) => {
            setAjoutOuvert(false);
            setSaisie(task);
          }}
          onFermer={() => setAjoutOuvert(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setAjoutOuvert(true)}
          aria-label={T.ajouter}
          className="bottom-onglets fixed right-4 z-20 mb-4 grid size-14 place-items-center rounded-full bg-brand-600 text-sur-marque shadow-lg transition-colors hover:bg-brand-700 active:bg-brand-800"
        >
          <PlusIcon className="size-7" />
        </button>
      )}

      {saisie && (
        <TaskSheet
          task={saisie}
          people={people}
          lists={lists}
          rappels={rappels.etat}
          onSave={saveTask}
          onDelete={removeTask}
          onClose={() => setSaisie(null)}
        />
      )}

      {reglageListe && (
        <ListSheet
          liste={reglageListe.id ? reglageListe : null}
          onSave={async (liste) => {
            const enregistree = await saveList(liste);
            const { accueille } = reglageListe;
            setReglageListe(null);
            // On vient de créer une liste pour la remplir : autant y entrer.
            // « Sans liste » s'est vidée : elle ne doit pas rester derrière.
            if (!liste.id) {
              navigate(adresseVue({ type: 'liste', id: enregistree.id }), { replace: accueille });
            }
            if (accueille) await moveUnlisted(enregistree);
          }}
          onDelete={async (id) => {
            await removeList(id);
            setReglageListe(null);
          }}
          onClose={() => setReglageListe(null)}
        />
      )}

      {reglageSansListe && (
        <SansListeSheet
          nombre={tasks.filter((task) => (task.listId ?? null) === null).length}
          lists={lists}
          onRanger={async (liste) => {
            await moveUnlisted(liste);
            setReglageSansListe(false);
            navigate(adresseVue({ type: 'liste', id: liste.id }), { replace: true });
          }}
          onNouvelleListe={() => {
            setReglageSansListe(false);
            setReglageListe({ accueille: true });
          }}
          onSupprimer={async () => {
            await removeUnlisted();
            setReglageSansListe(false);
            revenir();
          }}
          onClose={() => setReglageSansListe(false)}
        />
      )}

      {gestionMembres && (
        <PeopleSheet
          people={people}
          onAdd={addPerson}
          onRename={renamePerson}
          onRemove={async (id) => {
            await removePerson(id);
            if (filtre === id) setFiltre(null);
            await refresh({ silent: true });
          }}
          onClose={() => setGestionMembres(false)}
        />
      )}
    </div>
  );
}
