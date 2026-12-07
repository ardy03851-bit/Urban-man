/* ═══════════════════════════════════════════════════════════
   THE NAAS ARCHIVE — data layer
   Seed content + persistence (localStorage).
   Add a case by copying the shape of the seed object below,
   or use the "File a legend" form on the board.
   ═══════════════════════════════════════════════════════════ */

const ARCHIVE_VERSION = 1;
const STORE_KEY = "naas-archive.v1";

const SEED = {
  version: ARCHIVE_VERSION,
  meta: {
    title: "The Naas Archive",
    established: "2026",
    openedAt: "2026-01-14"
  },
  cases: [
    {
      id: "case-bladders-lane",
      ref: "K-001",
      title: "The Haunting of Bladders Lane",
      subtitle: "Three lamps, one gate that will not stay shut, and a figure that walks the fog between them.",
      place: "Naas",
      county: "Co. Kildare",
      status: "open",
      firstSeen: "c. 1968",
      verdict: "Unresolved · still reported",
      coords: { x: 31, y: 58 },
      cover: "assets/img/evidence-lights.jpg",
      tags: ["lane", "figure", "headlights", "streetlamps", "1960s", "piper's hill"],
      summary:
        "A short residential lane on the west side of Naas, older than the estates around it, where people report three things in the same order every time: the lamps dimming one by one, a figure standing under the middle lamp, and a gate at the far end that is open again in the morning no matter how it was chained.",
      body: [
        "Bladders Lane is not a road you would notice. It runs behind the older terraces on the west side of Naas, barely wide enough for one car, with a stone wall on one side and a bank of blackthorn on the other. In daylight it is a shortcut and nothing more. At night it is the last stretch of a walk home, and it is the stretch people talk about.",
        "The accounts are unusually consistent, which is what makes the file worth keeping. Nobody describes a monster. Nobody describes anything that would photograph well. What they describe is a sequence — always the same order, always the same three beats — as if the lane itself had a way of doing things and expected you to keep up.",
        "First the lamps. There are three of them along the lane, sodium, put up sometime in the late sixties and never modernised. Walkers report that as you pass the first, the second will dim — not fail, dim, the way a lamp does when something heavy passes beneath it — and then come back up once you are under it. The third lamp sometimes does not come on at all. People who grew up on the lane will tell you without any drama that you should not look up at the third lamp, and will not always be able to say why.",
        "Second, the figure. It stands under whichever lamp is dimming, at the far end of the pool of light rather than in the middle of it, and it does not move while you are looking. Witnesses disagree on almost everything else — height, coat, whether there is a face — but they agree that it is standing still and facing them, and that it is closer the next time you check. Not walking closer. Just closer.",
        "Third, the gate. At the top of the lane, where the wall meets the blackthorn, there is a wrought-iron gate that has been chained shut for as long as anyone remembers. Chain and a brass padlock, older than the estate behind it. Several people have reported finding it standing open, the chain hung neatly over the post rather than cut, and closing it again. It is open again the next morning. Nobody has ever been able to say who opens it, and the house it belongs to has been empty since the nineties.",
        "The oldest version of the story is not about a ghost at all. In the version told by people who were children on the lane in the sixties, it is about a man who walked home from Naas every night of his life and was killed on the road the one night he took a lift. The lamps, in that telling, are him still checking the way is clear. The gate is him still letting himself in. It is a gentler story than the ones that came after, and it is also the one that fits the testimony best.",
        "What the archive does not have is a photograph. Not a good one. Every attempt to photograph the lane at night has come back either empty of anything but fog, or too dark to read, or — twice now — with the flash catching nothing at all where the person taking it swears there was someone standing. That is not evidence of anything. It is only worth noting because it keeps happening.",
        "The lane is open to the public. It is somebody's way home. Whatever is on it has never hurt anyone, and the people who live along it are, on the whole, fond of it. If you walk it, walk it quietly, and if the second lamp dims, keep going — the gate at the top will be open by the time you get there."
      ],
      quote: {
        text: "It wasn't that it came towards me. It was that it was already nearer than it had been, and I hadn't seen it move.",
        cite: "Witness statement, K-001/S-04 · Naas, 2019"
      },
      facts: [
        { k: "Location", v: "Bladders Lane, Naas West, Co. Kildare" },
        { k: "Type", v: "Roadside apparition · repeating sequence" },
        { k: "Attestation", v: "Local, continuous since c. 1968" },
        { k: "Lamps", v: "3 sodium, unmodified, late 1960s" },
        { k: "Nearest landmark", v: "Piper's Hill College, 1.4 km" },
        { k: "Access", v: "Public lane · respect residents" }
      ],
      sightings: [
        {
          id: "s1",
          date: "Nov 2024",
          time: "23:10",
          title: "The lamps went out in order",
          body: "Walking back from a match in town with two friends. All three lamps went out one after another, then came back on one after another, like someone walking the lane switching them. Nothing was visible under them. My friend refused to look back and we didn't either.",
          tags: ["lamps", "group", "2024"],
          witness: "Anonymous, two others present",
          location: "Bladders Lane, lower end"
        },
        {
          id: "s2",
          date: "Feb 2023",
          time: "22:40",
          title: "Figure under the middle lamp",
          body: "Fog, the kind that sits low. A figure standing just at the edge of the light under the second lamp, facing me. I looked at my phone, looked up, and it was about ten metres closer, same position, still facing me. I walked the rest of the way looking at the ground.",
          tags: ["figure", "fog", "proximity"],
          witness: "Resident, Naas West",
          location: "Between the second and third lamp"
        },
        {
          id: "s3",
          date: "Oct 2021",
          time: "00:20",
          title: "Gate open again",
          body: "Chained it myself on the way out at half eleven. Came back at twenty past midnight, chain was hanging over the post, gate wide open. There was a smell of cold iron and wet grass. No car had passed. I closed it and heard the chain settle on its own.",
          tags: ["gate", "chain", "recurring"],
          witness: "Local, named to the archive",
          location: "Top of the lane, iron gate"
        },
        {
          id: "s4",
          date: "Dec 2019",
          time: "23:55",
          title: "It was already nearer",
          body: "The one thing I will not forget is that I had a clear view the whole time. I was watching it, I never looked away, and it was closer. It did not walk. It was simply at a different distance, the way a thing is when you have not been paying attention. Except I had.",
          tags: ["figure", "proximity", "statement"],
          witness: "Statement given 2020, held on file",
          location: "Bladders Lane, under the second lamp"
        },
        {
          id: "s5",
          date: "Summer 1994",
          time: "approx. 01:00",
          title: "Headlights that did not belong to a car",
          body: "Two lights came up behind us on the lane, close and steady, so we stepped in to let the car pass. Nothing passed. The lights went up over the wall and were gone. There is no road up there, only the field behind the terrace.",
          tags: ["headlights", "1990s", "field"],
          witness: "Two witnesses, told to the archive 2024",
          location: "Bladders Lane, upper bend"
        },
        {
          id: "s6",
          date: "c. 1968",
          time: "night, late",
          title: "The earliest account on file",
          body: "The version held by the people who were children on the lane then: a man walking home from Naas who was killed the one night he accepted a lift. He is on the lane still, checking the lights are lit before he turns in at the gate.",
          tags: ["origin", "1960s", "oral history"],
          witness: "Retold by a family on the lane, 3 generations",
          location: "Whole length of the lane"
        }
      ],
      evidence: [
        {
          id: "e1",
          img: "assets/img/evidence-figure.jpg",
          title: "Frame 4, roll 2",
          caption: "The only frame from a 2019 attempt that shows anything at all. Not offered as proof — offered as a record of what was reported."
        },
        {
          id: "e2",
          img: "assets/img/evidence-gate.jpg",
          title: "The gate, chained",
          caption: "Photographed in daylight, 2024. Chain and padlock are older than the estate behind them. The gate is found open, never cut."
        },
        {
          id: "e3",
          img: "assets/img/evidence-lights.jpg",
          title: "Lamp sequence",
          caption: "The three sodium lamps, looking south. Note the second lamp: dimmed at the time of exposure, with nobody under it."
        },
        {
          id: "e4",
          img: "assets/img/evidence-hedge.jpg",
          title: "Blackthorn bank",
          caption: "The eastern bank, mid-lane. Several witnesses place the figure against this hedge rather than on the road."
        }
      ],
      notes: [
        {
          id: "n1",
          icon: "i",
          body: "Three things keep this case open: the sequence is identical across sixty years, the witnesses have nothing to gain, and the gate is found open by people who do not know the story. The third is the one that interests me.",
          author: "The archivist",
          date: "Jan 2026"
        },
        {
          id: "n2",
          icon: "ii",
          body: "Cross-checked against the 1968 oral account collected from the family at the top of the lane. It is the only version that explains the lamps rather than simply reporting them. Worth more than any photograph.",
          author: "Field note",
          date: "Mar 2026"
        },
        {
          id: "n3",
          icon: "iii",
          body: "Practical note for anyone walking the lane: it is a working lane with people living on it. No torches in windows, no shouting, no filming strangers' houses. The archive will not publish anything that identifies a resident.",
          author: "Archive policy",
          date: "2026"
        }
      ],
      createdAt: "2026-01-14T09:00:00.000Z",
      updatedAt: "2026-11-02T20:00:00.000Z"
    },
    {
      id: "case-pipers-hill-bell",
      ref: "K-002",
      title: "The 3:33 Bell",
      subtitle: "A school bell that rings when the school is empty, and a figure on the pitch that never quite finishes a walk.",
      place: "Piper's Hill, Naas",
      county: "Co. Kildare",
      status: "cold",
      firstSeen: "c. 1987",
      verdict: "Unresolved · quiet since 2011",
      coords: { x: 57, y: 41 },
      cover: "assets/img/evidence-hedge.jpg",
      tags: ["school", "bell", "pitch", "1980s", "piper's hill"],
      summary:
        "For years after the college's old bell was disconnected, staff and students reported hearing it ring at 3.33 a.m. — one strike, then silence — and a figure crossing the all-weather pitch in the same direction every time, never reaching the far side.",
      body: [
        "The old bell at Piper's Hill came out of the wall in the nineties and has been in a store room ever since. Which is why the 3.33 stories are so stubborn: the thing that rings is not there any more, and the people who hear it are usually the ones who would know that.",
        "The pattern is remarkably dull, and that is what makes it convincing. One strike, not a peal. Always around twenty-two minutes past three in the morning. Always from the direction of the science block, which is the oldest part of the buildings and the only part with a bell housing still bolted to the gable.",
        "Then the pitch. A figure out on the all-weather, walking a steady line from the eastern goal towards the western one, unhurried. People who have watched it from the car park agree on the walk and disagree on the rest. It is never seen to arrive. It is never seen to reach the far goal. The light on that side of the pitch flicks off for a moment at some point during every account, and that is usually where the story stops.",
        "This file went cold in 2011, when the floodlights were replaced and the bell housing was capped. There has been one report since — 2019, a caretaker, one strike, no figure. It is kept open on this archive only because a cold file is not the same as a closed one.",
        "Worth noting for anyone writing it up: the school is a working school. Nothing here is an invitation to go onto the grounds at night. The archive will not publish the name of any member of staff who has reported the bell, and asks the same of anyone retelling it."
      ],
      quote: {
        text: "One strike. That's the thing nobody puts in the story. It isn't a ringing bell. It's one strike, and then you're standing in a car park at half three waiting for it to happen again.",
        cite: "Witness statement, K-002/S-02 · Naas, 2026"
      },
      facts: [
        { k: "Location", v: "Piper's Hill, Naas, Co. Kildare" },
        { k: "Type", v: "Repeating sound · figure on the pitch" },
        { k: "Attestation", v: "Staff and students, c. 1987–2011" },
        { k: "Bell", v: "Removed in the 1990s; housing capped 2011" },
        { k: "Nearest landmark", v: "Bladders Lane, 1.4 km" },
        { k: "Access", v: "Private grounds · not an invitation" }
      ],
      sightings: [
        {
          id: "s1",
          date: "Mar 2019",
          time: "03:33",
          title: "One strike, after the bell was capped",
          body: "Caretaker, late, locking up after a match. One strike from the science block gable. He checked the housing the next morning: capped, bolted, no bell inside. Nothing on the pitch that night.",
          tags: ["caretaker", "bell", "2019"],
          witness: "Staff member, anonymous",
          location: "Science block gable"
        },
        {
          id: "s2",
          date: "Nov 2006",
          time: "03:30",
          title: "The walk that doesn't finish",
          body: "Watched from the car park for maybe four minutes. The figure walked from the east goal towards the west at the same pace the whole time. It was nowhere near the far goal when the light went off, and there was nobody there when it came back.",
          tags: ["figure", "pitch", "light"],
          witness: "Two witnesses in a car",
          location: "All-weather pitch"
        },
        {
          id: "s3",
          date: "c. 1987",
          time: "03:30",
          title: "The first account on file",
          body: "Students staying late for a drama rehearsal reported one strike from the gable and a figure crossing the pitch. The story has not changed meaningfully in thirty-eight years, which is either remarkable or just what a good story does.",
          tags: ["origin", "1980s", "students"],
          witness: "Retold by three former students",
          location: "Science block and pitch"
        }
      ],
      evidence: [
        {
          id: "e1",
          img: "assets/img/evidence-hedge.jpg",
          title: "The pitch boundary",
          caption: "The hedge line behind the eastern goal, where witnesses describe the figure starting its walk. Photographed in daylight, 2026."
        },
        {
          id: "e2",
          img: "assets/img/evidence-figure.jpg",
          title: "Frame 11 (unverified)",
          caption: "Offered by a former student without a date. Included because of the walk, not because it proves anything — the archive cannot verify when or where it was taken."
        }
      ],
      notes: [
        {
          id: "n1",
          icon: "i",
          body: "The 3.33 detail is the most useful thing in the file. Round numbers are how stories get told; odd ones are how they get remembered. Whoever first said 3.33 was not inventing a ghost story, they were reporting a nuisance.",
          author: "The archivist",
          date: "Feb 2026"
        }
      ],
      createdAt: "2026-02-11T10:00:00.000Z",
      updatedAt: "2026-08-19T21:05:00.000Z"
    }
  ]
};
