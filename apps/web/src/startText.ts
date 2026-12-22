/**
 * The start page's text up to the suspects, in Johannes's own words (English), section by section. A paragraph may
 * hold [label](key) links, the keys looked up by the page (repo, evidence). A slot is where the page draws something that is not
 * text: the three simple boxes, the interactive demo, the reasonable-doubt chart and table, and the button that skips down to the results.
 */
export type Block = { h: string } | { p: string } | { ul: string[] } | { ol: string[] } | { slot: 'simple' | 'demo' | 'doubt' | 'skip' }
export type StartSectionId = 'about' | 'background' | 'goals' | 'model' | 'evidence' | 'results'
export interface StartSection {
  id: StartSectionId
  title: string
  blocks: Block[]
}

export const START_EN: StartSection[] = [
  {
    id: 'about',
    title: 'About this work',
    blocks: [
      { p: 'This research uses statistics to determine the most likely murderer of Olof Palme, and to vindicate all people who have been wrongly accused of the murder.' },
      { p: 'Where there has previously been a mountain of unstructured evidence with wild speculation, we bring order and hard numbers.' },
      { p: 'Because many independent pieces of evidence point the same way, the results single out one suspect, with a certainty high enough to convict in a court of law.' },
      { slot: 'skip' },
    ],
  },
  {
    id: 'background',
    title: 'Background: The Murder',
    blocks: [
      { p: 'On 28 February 1986, at 23:21, Prime Minister Olof Palme was shot dead on Sveavägen in Stockholm, walking home from the cinema with his wife Lisbeth. The killer fired two shots from a .357 Magnum and ran.' },
      { p: 'The police investigation that ensued was the largest in Swedish history. Yet despite the effort, no one stands convicted of the murder.' },
      { p: 'The police and media put forward several theories, ranging from a right-wing South African conspiracy to a communist PKK assassination plot.' },
      { p: 'In 1989, Christer Pettersson was found guilty (Tingsrätt), but cleared of all charges in a higher instance (Hovrätt). Mr. Pettersson died in 2004.' },
      { p: 'In 2020 the prosecutor closed the case and named Stig Engström as the primary suspect. Stig Engström had died in 2000, so he could not be tried.' },
    ],
  },
  {
    id: 'goals',
    title: 'Goals and Motivation',
    blocks: [
      { p: 'The mistakes by the police, the justice system, and the media have let the guilty party walk free, and left the public to make up many inconsistent theories of their own about who’s guilty.' },
      { p: 'This work is an attempt to show with numbers which suspects are innocent in the murder of Olof Palme, and establish the truly guilty person—but only as far as the numbers allow.' },
    ],
  },
  {
    id: 'model',
    title: 'The model',
    blocks: [
      { p: 'Before delving into the results, it’s best to weigh the evidence without regard to which suspect it points to. Following the scientific method, a statistical model is formed that predicts the likelihood of different scenarios.' },
      { h: 'How The Computer Model Was Built' },
      { p: 'The model was built by a senior software engineer with a working knowledge of statistics and machine learning, and extensive knowledge in software development. While AI was used to build the application, it was led by the author.' },
      { p: 'The source code, including the model and all parameters, is available for the public on [GitHub](repo).' },
      { h: 'How The Research Was Done' },
      { p: 'AI was also used to find sources and sift through mountains of material that would have taken a human an unreasonably long time. The numbers in this model rest on these sources. For transparency, evidence is listed with its sources, and guesses are marked. Some of the numbers are known to be imperfect and we welcome contributions to improve the model.' },
    ],
  },
  {
    id: 'evidence',
    title: 'How Evidence is Quantified',
    blocks: [
      { p: 'We gather all the evidence we can, but different pieces of evidence carry different weight based on the following properties:' },
      {
        ul: [
          'quantifiability: in the model, each piece of evidence has to be converted into a number. Therefore, certain evidence has to be left out. More often than not, difficulty in quantifying a piece of evidence means that the evidence is not significant.',
          'certainty: we prefer evidence that can be established with some certainty. When a fact cannot be established with certainty yet is still valuable to the model, it is weighted by the probability that it is true.',
          'independent variables: when probabilistic variables are not independent, they become difficult to model and must therefore either be compensated for or left out.',
        ],
      },
      { p: 'Evidence is not selected based on whether it makes any given party more or less likely, as that would skew the results. For example, even if five pieces of evidence point in one direction, the sixth piece that points in the other must be included (in so far as it qualifies based on the criteria above).' },
      { h: 'How the model works' },
      { p: 'The model is one calculation. Numbers go in at the top and the probability of every case comes out at the bottom.' },
      { slot: 'simple' },
      { h: 'How the Bayesian model works' },
      { p: 'The model starts with how likely each person is to have done it before any evidence is looked at. For example, if the murder was spontaneous, the starting point is the number of people near the murder scene.' },
      { p: 'Each piece of evidence then scales that by how much likelier it is if the suspect did it. For example, a person with an alibi has a factor near zero, which clears them of suspicion, while a person who matches the witness description gets a higher factor, depending on how unusual that trait is.' },
      { p: 'Last, the numbers are normalised with Bayes’ rule, so that the probabilities of all possible cases (everyone included) add up to 100%.' },
      { p: 'To get a sense for it, the interactive demo below shows a simplified example with two made-up suspects, A and B.' },
      { slot: 'demo' },
      { p: 'This research is presented in a format that lets you change the numbers in the calculation. For example, you may want to make a more pessimistic estimation, or you may want to discount evidence that you disagree with.' },
      { p: '[See all the evidence](evidence)' },
    ],
  },
  {
    id: 'results',
    title: 'Results: Would Someone Have Been Convicted?',
    blocks: [
      { p: 'The parameters are sourced facts where possible, and cautious estimates otherwise, so a result that points to overwhelming evidence against one suspect should be taken seriously, and not dismissed as a toy result. It would be an injustice to put a rigorous calculation on par with unsubstantiated speculation.' },
      { p: 'Given the rigour with which this research was conducted, it should ultimately be possible to present it in a court of law as judicial proof. Consider that a court does very much the same thing as our model—only less formally:' },
      {
        ol: [
          'The prosecution and the defence present evidence (parameters)',
          'The jurors weigh the evidence in their heads (model)',
          'The jurors reach a verdict of guilty or not guilty, depending on how much doubt they accept.',
        ],
      },
      { p: 'This is the same process as the model presented here, only that the juror’s model is not shared or written down, so it cannot easily be scrutinized. Jurors are not necessarily educated in statistics, so they may be unaware of how to handle dependent variables, which easily leads to bias.' },
      { p: 'Certainly, a high or low probability in this model does not mean that the suspect absolutely did it—even an improbable event can happen. But jurors operate under the same limitation, knowing that they will need to take some level of risk of condemning an innocent person.' },
      { p: 'Research has been done in this area, where researchers have figured out how much risk different types of actors are willing to take when convicting. The thresholds are presented in the line chart below, where the suspects in the Palme investigation are also marked based on the output from our model.' },
      { slot: 'doubt' },
    ],
  },
]

/** The same text in Swedish, translated from Johannes's English; the same sections, blocks and slots in the same order. */
export const START_SV: StartSection[] = [
  {
    id: 'about',
    title: 'Om arbetet',
    blocks: [
      { p: 'Den här forskningen använder statistik för att fastställa vem som troligast mördade Olof Palme, och för att ge upprättelse åt alla som felaktigt har anklagats för mordet.' },
      { p: 'Där det tidigare har funnits ett berg av ostrukturerade bevis och vilda spekulationer skapar vi ordning och hårda siffror.' },
      { p: 'Eftersom många oberoende bevis pekar åt samma håll pekar resultaten ut en misstänkt, med så hög säkerhet att det räcker för en fällande dom i en domstol.' },
      { slot: 'skip' },
    ],
  },
  {
    id: 'background',
    title: 'Bakgrund: Mordet',
    blocks: [
      { p: 'Den 28 februari 1986, klockan 23.21, sköts statsminister Olof Palme till döds på Sveavägen i Stockholm, på väg hem från bion med sin fru Lisbeth. Gärningsmannen sköt två skott med en .357 Magnum och sprang.' },
      { p: 'Polisutredningen som följde var den största i svensk historia. Trots insatsen står ingen dömd för mordet.' },
      { p: 'Polisen och medierna lade fram flera teorier, från en sydafrikansk högerkonspiration till en kommunistisk mordkomplott från PKK.' },
      { p: 'År 1989 dömdes Christer Pettersson i tingsrätten, men friades på alla punkter i en högre instans (hovrätten). Pettersson dog år 2004.' },
      { p: 'År 2020 lade åklagaren ned utredningen och pekade ut Stig Engström som huvudmisstänkt. Stig Engström hade dött år 2000 och kunde därför inte åtalas.' },
    ],
  },
  {
    id: 'goals',
    title: 'Mål och motivation',
    blocks: [
      { p: 'Misstagen från polisen, rättsväsendet och medierna har låtit den skyldige gå fri, och lämnat allmänheten att hitta på många egna, motstridiga teorier om vem som är skyldig.' },
      { p: 'Det här arbetet är ett försök att med siffror visa vilka misstänkta som är oskyldiga till mordet på Olof Palme, och att fastställa vem som verkligen är skyldig – men bara så långt siffrorna räcker.' },
    ],
  },
  {
    id: 'model',
    title: 'Modellen',
    blocks: [
      { p: 'Innan vi går in på resultaten är det bäst att väga bevisen utan hänsyn till vilken misstänkt de pekar mot. Enligt den vetenskapliga metoden byggs en statistisk modell som förutsäger sannolikheten för olika händelseförlopp.' },
      { h: 'Hur datormodellen byggdes' },
      { p: 'Modellen byggdes av en senior mjukvaruutvecklare med praktisk kunskap i statistik och maskininlärning, och gedigen erfarenhet av mjukvaruutveckling. AI användes för att bygga applikationen, men arbetet leddes av upphovspersonen.' },
      { p: 'Källkoden, inklusive modellen och alla parametrar, finns tillgänglig för allmänheten på [GitHub](repo).' },
      { h: 'Hur researchen gjordes' },
      { p: 'AI användes också för att hitta källor och gå igenom berg av material som skulle ha tagit en människa orimligt lång tid. Siffrorna i modellen vilar på dessa källor. För öppenhetens skull listas bevisen med sina källor, och gissningar är markerade. En del av siffrorna är kända för att vara ofullständiga, och vi välkomnar bidrag som förbättrar modellen.' },
    ],
  },
  {
    id: 'evidence',
    title: 'Hur bevis kvantifieras',
    blocks: [
      { p: 'Vi samlar in alla bevis vi kan hitta, men olika bevis väger olika tungt beroende på följande egenskaper:' },
      {
        ul: [
          'kvantifierbarhet: i modellen måste varje bevis omvandlas till en siffra. Därför måste vissa bevis lämnas utanför. Oftare än inte betyder svårigheten att kvantifiera ett bevis att beviset inte är betydelsefullt.',
          'säkerhet: vi föredrar bevis som kan fastställas med viss säkerhet. När ett faktum inte kan fastställas säkert men ändå är värdefullt för modellen vägs det med sannolikheten att det är sant.',
          'oberoende variabler: när sannolikhetsvariabler inte är oberoende blir de svåra att modellera och måste därför antingen kompenseras för eller lämnas utanför.',
        ],
      },
      { p: 'Bevis väljs inte ut efter om de gör en viss part mer eller mindre trolig, eftersom det skulle snedvrida resultaten. Även om fem bevis pekar åt ett håll måste till exempel ett sjätte som pekar åt andra hållet tas med (så länge det uppfyller kriterierna ovan).' },
      { h: 'Så fungerar modellen' },
      { p: 'Modellen är en enda beräkning. Siffror går in överst och sannolikheten för varje fall kommer ut nederst.' },
      { slot: 'simple' },
      { h: 'Så fungerar den bayesianska modellen' },
      { p: 'Modellen börjar med hur troligt det är att varje person gjorde det innan några bevis har vägts in. Om mordet till exempel var spontant är utgångspunkten antalet personer i närheten av mordplatsen.' },
      { p: 'Varje bevis skalar sedan det med hur mycket troligare beviset är om den misstänkte gjorde det. En person med alibi får till exempel en faktor nära noll, vilket friar personen från misstanke, medan en person som stämmer med vittnesbeskrivningen får en högre faktor, beroende på hur ovanligt det draget är.' },
      { p: 'Sist normaliseras siffrorna med Bayes sats, så att sannolikheterna för alla möjliga fall (alla inräknade) blir 100 % tillsammans.' },
      { p: 'För att få en känsla för det visar det interaktiva demot nedan ett förenklat exempel med två påhittade misstänkta, A och B.' },
      { slot: 'demo' },
      { p: 'Forskningen presenteras i ett format där du kan ändra siffrorna i beräkningen. Du kanske till exempel vill göra en mer pessimistisk uppskattning, eller bortse från bevis som du inte håller med om.' },
      { p: '[Se alla bevis](evidence)' },
    ],
  },
  {
    id: 'results',
    title: 'Resultat: Skulle någon ha dömts?',
    blocks: [
      { p: 'Parametrarna är belagda fakta där det går, och annars försiktiga uppskattningar, så ett resultat som pekar på överväldigande bevis mot en misstänkt bör tas på allvar, och inte avfärdas som ett leksaksresultat. Det vore orättvist att jämställa en noggrann beräkning med obelagda spekulationer.' },
      { p: 'Med tanke på hur noggrant den här forskningen har gjorts borde det i slutändan gå att lägga fram den i en domstol som juridiskt bevis. Tänk på att en domstol gör ungefär samma sak som vår modell – bara mindre formellt:' },
      {
        ol: [
          'Åklagarsidan och försvaret lägger fram bevis (parametrar)',
          'Nämndemännen väger bevisen i huvudet (modell)',
          'Nämndemännen kommer fram till en fällande eller friande dom, beroende på hur mycket tvivel de godtar.',
        ],
      },
      { p: 'Det är samma process som modellen som presenteras här, bara att nämndemannens modell inte delas eller skrivs ned, och därför inte lätt kan granskas. Nämndemän är inte nödvändigtvis utbildade i statistik, så de vet kanske inte hur beroende variabler ska hanteras, vilket lätt leder till partiskhet.' },
      { p: 'Visst betyder en hög eller låg sannolikhet i modellen inte att den misstänkte helt säkert gjorde det – även en osannolik händelse kan inträffa. Men nämndemän arbetar under samma begränsning, och vet att de måste ta en viss risk att döma en oskyldig.' },
      { p: 'Det har forskats på området, där forskare har tagit reda på hur stor risk olika typer av aktörer är villiga att ta när de dömer. Trösklarna visas i linjediagrammet nedan, där de misstänkta i Palmeutredningen också är markerade utifrån resultatet från vår modell.' },
      { slot: 'doubt' },
    ],
  },
]
