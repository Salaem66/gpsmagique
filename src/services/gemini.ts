import type { StoryChapter, Waypoint, Place } from '../types';

const MISTRAL_API_KEY = import.meta.env.VITE_MISTRAL_API_KEY;

export async function generateStory(
  childName: string,
  origin: Place,
  destination: Place,
  waypoints: Waypoint[],
): Promise<StoryChapter[]> {
  const allStops = [
    { name: origin.name.split(',')[0], coordinates: origin.coordinates },
    ...waypoints.map((w) => ({ name: w.name, coordinates: w.coordinates })),
    { name: destination.name.split(',')[0], coordinates: destination.coordinates },
  ];

  const stopNames = allStops.map((s) => s.name).join(', ');

  const prompt = `Tu es un conteur pour enfants. Écris une SEULE histoire continue pour ${childName}, qui voyage en voiture à travers ces lieux dans l'ordre : ${stopNames}.

L'histoire doit se lire comme un SEUL récit fluide, pas comme des chapitres séparés. C'est le même voyage, la même quête, les mêmes personnages d'un bout à l'autre. Imagine un livre de conte qu'on lit page après page.

Commence par inventer UNE quête unique (ex: retrouver un objet magique, aider un animal, résoudre un mystère) et UN compagnon magique qui accompagne ${childName} pendant tout le trajet. Chaque passage dans un lieu fait avancer cette MÊME quête.

Format STRICT — réponds UNIQUEMENT avec ces blocs, rien avant ni après :
---CHAPITRE---
TITRE: [titre court]
LIEU: [nom exact du lieu tel que listé]
CONTENU: [4-6 phrases qui continuent naturellement la suite de l'histoire. Jamais de "Dans ce nouveau chapitre" ou de transition artificielle. Le texte doit couler comme si on tournait la page d'un livre.]
---FIN---

Exactement ${allStops.length} blocs, un par lieu.

Règles :
- Le compagnon magique et la quête sont présents du début à la fin
- Chaque passage mentionne le lieu réel de façon naturelle et créative
- Le ton est chaleureux, merveilleux, adapté aux 4-10 ans
- Le prénom ${childName} revient régulièrement
- Les phrases s'enchaînent naturellement d'un bloc à l'autre, comme un seul texte continu
- Le dernier bloc conclut la quête avec une fin heureuse`;

  console.log('[Story] Calling Mistral API...');

  const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MISTRAL_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'mistral-small-latest',
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Mistral API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text: string = data.choices?.[0]?.message?.content || '';
  console.log('[Story] Response received, length:', text.length);

  const chapters: StoryChapter[] = [];
  const parts = text.split('---CHAPITRE---');

  for (const part of parts) {
    if (!part.includes('---FIN---')) continue;
    const block = part.split('---FIN---')[0];
    const titleMatch = block.match(/TITRE:\s*(.+)/);
    const lieuMatch = block.match(/LIEU:\s*(.+)/);
    const contenuMatch = block.match(/CONTENU:\s*([\s\S]+?)(?=\n---|\s*$)/);

    if (titleMatch && contenuMatch) {
      const lieu = lieuMatch?.[1]?.trim() || '';
      const matchingStop = allStops.find(
        (s) => s.name.toLowerCase() === lieu.toLowerCase()
      ) || allStops[Math.min(chapters.length, allStops.length - 1)];

      chapters.push({
        title: titleMatch[1].trim(),
        content: contenuMatch[1].trim(),
        waypointName: lieu,
        coordinates: matchingStop.coordinates,
      });
    }
  }

  console.log('[Story] Parsed chapters:', chapters.length);
  return chapters;
}
