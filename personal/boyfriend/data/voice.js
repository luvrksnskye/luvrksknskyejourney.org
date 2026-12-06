export const chapters = ['books', 'boxes', 'plant', 'computer', 'cat', 'window'];

export const scenes = {
  intro: String.raw`
    <???> ...
    <???> Oh.\| You're here.
    <???> No, don't get up.\! Not yet.\! The rain hasn't finished its song.
    <???> Hi there, REGRE.\! It's really you, isn't it?
    <???> I wasn't sure you'd come.\! Doors like this one are easy to miss...\| especially when you're tired.
    <???> And you've been tired for a while, haven't you?
    <???> ...
    <???> It's okay.\! You don't have to say anything.
    <???> There's only one rule in this room.\! Nobody needs anything from you here.
    <???> You can just...\| be.
    ? Do you know where you are? | Yes > know | No > lost
    @know
    <???> Of course you do.\! You've always been good at noticing things.
    <???> The little details.\! The ones other people walk right past.
    > room
    @lost
    <???> That's alright.\! I didn't either, the first time.
    <???> It took a while to make.\! The window, the plants, the moon on its little string...\| one piece at a time.
    > room
    @room
    <???> Someone made this place for you.
    <???> Every corner of it was put here on purpose.\! Even the rain.\! \SINV[1]Especially\SINV[0] the rain.
    <???> I think she wanted you to have somewhere quiet to come back to.
    <???> Somewhere that stays the same...\| even when everything outside keeps changing.
    <???> ...
    <???> Look around, if you want.\! Touch things.\! They remember more than you'd think.
    <???> And when you're ready...\| I'll tell you about her.
    * The rain softens, as if it's listening.
  `,

  books: String.raw`
    * An old notebook rests on the desk.\! Its corners are soft from being opened so many times.
    <???> Ah...\| you found her notebook.
    <???> She writes in it when the words get too big to keep inside.
    <???> Most of it is about you.\! I hope that doesn't embarrass you.
    <???> ...\| It probably does.\! Haha.
    <???> Do you want to know how it started?
    <???> She says you two met by accident.\! One small chance, and then another, and then another...
    <???> Like two raindrops finding each other on the same window.
    <???> But if you ask her quietly, late at night, when she's too sleepy to pretend...
    <???> she'll tell you she thinks some things were always meant to happen.
    <???> ...
    <???> She met you at the moment she least expected anything.
    <???> Her life was loud back then.\! Heavy.\! Very, very tired.
    <???> She wasn't looking for anyone.\! I don't think she was even looking for herself.
    <???> And then...\| there you were.
    <???> You became friends first.\! The kind that talk for hours about nothing and everything.
    <???> The kind that laugh at jokes that aren't even funny, just because the other one is laughing.
    <???> You still are, you know.\! Her best friend.
    <???> She told me once that she doesn't only look at you with the eyes of someone in love.
    <???> She looks at you with the eyes of a friend who trusts you.\!<br>Completely.
    <???> From the beginning to the end.
    <???> I think that's rarer than people realize.
    <???> Go on.\! Read it.\! I'll be right here.
  `,

  boxes: String.raw`
    * A stack of boxes, tied with string.\! Something inside rattles softly.
    <???> These are full of moments.
    <???> Not the big ones, mostly.\! The small ones nobody else would bother keeping.
    <???> A photo taken at a bad angle.\! A message sent without thinking twice.\! A day that was ordinary...\| until it wasn't.
    <???> She keeps all of them.
    <???> I think she's scared of forgetting.\! Not you.\! Never you.
    <???> Just the little shapes of things.\! The way a certain afternoon felt.\! The color of a certain night.
    <???> Days slip by so quietly.\! You blink, and a whole season is gone.
    <???> She can't stop time.\! Nobody can.
    <???> So she does the only thing she knows how to do.\! She saves what she can.
    <???> She puts it in a box, ties it with string, and writes the date on the side.
    <???> ...
    <???> If the days ever start slipping through your fingers too...\| come back here.
    <???> Everything is still inside.\! Nothing in these boxes ever gets old.
  `,

  plant: String.raw`
    * A small plant sits on the desk.\! Its leaves lean toward the glass, toward whatever light is left.
    <???> This one has been growing since February.
    <???> The \c[4]fifth\c[0] of February, to be exact.\! She'll correct you if you get it wrong.
    <???> ...
    <???> She never expected any of this, you know.
    <???> She never asked for anything.\! Not a promise.\! Not a love painted perfectly in pink and blue, like the ones in stories.
    <???> I think that's the best part.
    <???> She expected nothing...\| and you came anyway.
    <???> And then you stayed.
    <???> ...
    <???> Plants are funny.\! You never see them grow.
    <???> You just turn around one day, and there's a new leaf that wasn't there before.
    <???> That's how it was with you two, I think.\! Nobody planned it.\! Nobody forced it.
    <???> It just kept growing, quietly, while you were both busy being friends.
    <???> And after all this time...\| your gentle heart still surprises her.
    <???> Every single time.
  `,

  computer: String.raw`
    * The old computer hums.\! Somewhere inside it, a song is waiting to be played.
    <???> She made you a little radio.
    <???> Songs that sound like rain, mostly.\! Songs that sound like staying in.
    <???> Music is one of the ways she talks when her own words aren't enough.
    <???> And you...\| you light up when you talk about music.\! Did you know that?
    <???> She notices.\! She notices everything about you.
    <???> The way your voice gets deeper when you're sleepy.
    <???> The way you get excited about stars, and numbers, and the strange, beautiful rules that hold the universe together.
    <???> The way you build little things on your computer late at night, just to see if they'll work.
    <???> She loves that you're curious.\! That you still get amazed by things.
    <???> She says you still look at the world the way a kid does.\! Curious.\! Unguarded.
    <???> ...\| She means that as the highest compliment.
    <???> Play something.\! The room likes it when there's music.
  `,

  cat: String.raw`
    * A ghostly cat is curled up on top of the computer.\! He doesn't seem to mind you.
    <???> Oh, him?\! He's been here longer than I have.
    <???> You can pet him.\! He won't disappear.
    <???> ...
    <???> You call her your \c[4]fresita\c[0].\! She pretends it's silly.\! She keeps it anyway.
    <???> He keeps a list for her.\! The little things.
    <???> Not grand gestures.\! She never needed those.
    <???> The good morning messages.\! The way you remember the small parts of her day.\! Your patience when school gets too heavy.
    <???> You probably don't notice you're doing any of it.
    <???> That's exactly why it matters.
    <???> Anyone can be kind when they're trying to be.\! You're kind when you aren't even thinking about it.
    <???> She noticed.\! She wrote it down, so she wouldn't forget.
    <???> Pet him.\! He'll tell you some of them.
  `,

  window: String.raw`
    * Rain slides down the glass in slow, crooked lines.\! The city outside is blurred and quiet.
    <???> Can you hear it?
    <???> She loves the rain.\! She always has.
    <???> Rain makes everything slow down.\! It gives people permission to stay inside, and rest, and not be anything for a while.
    <???> ...
    <???> I want to tell you something.\! But it's a little heavy.
    ? Is that okay? | It's okay > heavy | Not now > later
    @later
    <???> That's alright.\! The window will still be here.
    <???> Wipe the glass, if you want.\! Someone left something written on it.
    !result later
    > end
    @heavy
    <???> There was a time when everything around her started to crack.
    <???> Her life felt like it was coming apart.\! Piece by piece...\| and then all at once.
    <???> Some people left.\! Some people stood far away and watched it happen.
    <???> She felt very, very alone.
    <???> \QUAKE[1]...\QUAKE[0]
    <???> But you stayed.
    <???> ...
    <???> You were the only one who stayed.
    <???> You didn't try to fix her.\! You didn't tell her to be stronger.
    <???> You were just...\| there.\! Beside her.
    <???> Through the bad, and the worse, and eventually...\| the good.
    <???> She doesn't say it often.\! Saying it out loud makes her chest feel too full.
    <???> But she remembers.\!<br>She remembers all of it.
    <???> She told me you're like a cure for her soul.
    <???> Not the kind that fixes everything at once.\! The kind that works slowly, a little every day, without anyone noticing.
    * The rain keeps falling.\! For once, it doesn't feel cold.
  `,

  moon: String.raw`
    * A paper moon hangs from the ceiling on a thin string.\! It glows the color of warm milk.
    <???> This is the light of the room.
    <???> She wanted a moon instead of a lamp.\! A moon is gentler.\! It doesn't ask you to wake up.
    <???> ...
    <???> I'll tell you more about the moon later.\! When you've seen the rest of the room.
    @again
    * The moon sways on its string.
    <???> Not yet.\! Look around a little more.
    <???> The moon will let you know when it's time.
  `,

  calling: String.raw`
    * Somewhere above you, the moon flickers.
    * It's glowing a little brighter than before.
  `,

  ending: String.raw`
    * The moon is warm to the touch.\! Its light spills over your hands.
    <???> You looked at everything.
    <???> Thank you.\! That means more to me than I can say.
    <???> There's one more thing I wanted to tell you.\! The part she has the hardest time saying.
    <???> ...
    <???> For most of her life, she was scared.
    <???> Scared of not doing enough with her existence.\! Of wasting it.\! Of becoming nothing worth remembering.
    <???> She worried about it so much...\| that somewhere along the way, she lost herself.
    <???> She forgot who she already was, because she was so busy chasing who she was supposed to become.
    <???> \QUAKE[1]It still happens sometimes.\QUAKE[0]
    <???> She drifts.\! The ground gets very far away.\! Everything gets loud, and she can't find the floor.
    <???> ...
    <???> And then there's you.
    <???> And somehow...\| she lands.
    <???> You bring her back down to earth.\! You don't even have to try.
    <???> You just say her name...\| and the world gets quiet again.
    <???> For the first time, she has someone beside her who makes her want to grow.
    <???> Not into someone else.\! Into herself.
    <???> Even in the small things.\! Even in the silly ones.
    <???> Because to you, nothing she loves is ever silly.
    <???> Do you know how much that means?
    <???> She spent her whole life thinking she had to earn the right to love things.
    <???> And you just...\| let her.
    <???> ...
    <???> Because of you, she understood so many things.
    <???> She's standing where she is today because of who walked next to her.
    <???> She loves you.\! Not in a loud way.\! In the way that stays.
    <???> You've done so much for her.\! You keep doing it, every day, without asking for anything back.
    <???> She laughs a little when she says it...\| like she still can't believe it either.
    <???> She feels lucky.\! She doesn't say it lightly.
    <???> ...
    ? Will you stay with her? | Yes > stay | Always > stay
    @stay
    <???> I knew you'd say that.
    <???> Haha...\| I think I knew it before you did.
    <???> I have to go now.\! The rain is almost done with its song.
    <???> I only wanted to see you once.\! To know that she was being looked after.
    <???> And she is.\! I can see it.
    <???> Stay as long as you like.\! Listen to the rain.\! Read the notebook again.\! Pet the cat.
    <???> And on the days when it's hard...\| when it's raining somewhere else, and you're far away, and tired...
    <???> remember there's a room here that will always be warm for you.
    <???> She'll always leave the light on.
    <???> Goodbye, REGRE.
    !lamp
    * The moon glows softly.\! The room feels a little warmer than before.
  `,

  after: String.raw`
    * The moon sways gently on its string.
    * It's quiet.\! But it doesn't feel empty.
  `,

  photo0: String.raw`
    !picture 0
    * A photo of two cats, curled up into one sleepy shape.\! One black, one white.
    <???> She says this one is the two of you.
    <???> Look how they hold on to each other.\! Neither one is holding tighter.
    <???> She put it first.\! Right where the light finds it in the morning.
    !picture off
    @again
    !picture 0
    * Two cats, still asleep.\! Neither of them wants to move first.
    !picture off
  `,

  photo1: String.raw`
    !picture 1
    * Two cats sitting side by side, looking at the same thing.\! The white one is wearing a tiny pink bow.
    <???> "us, yes yes."\! That's what she wrote under it.
    <???> I like this one.\! They aren't looking at each other.\! They're looking in the same direction.
    <???> I think that's a kind of love too.
    !picture off
    @again
    !picture 1
    * Yes yes.
    !picture off
  `,

  photo2: String.raw`
    !picture 2
    * A black cat holding a white cat close.\! Both of them asleep on a pink pillow.
    <???> "him and me."
    <???> Sometimes she looks at this one for a long time.
    <???> Not because she's sad.\! Because it feels like home.
    <???> Out of everyone...\| in a world this big and this loud...\| you found each other.
    !picture off
    @again
    !picture 2
    * Still asleep.\! Still holding on.
    !picture off
  `,

  photo3: String.raw`
    !picture 3
    * A little drawing.\! Two people bundled up in the snow, sharing one long scarf beside a snowman.
    <???> "It's cold..."\! "Me too..."
    <???> She says the scarf is the important part.\! One scarf.\! Long enough for two.
    <???> When it's cold, you don't need much.\! Just someone who stays close enough to share it.
    !picture off
    @again
    !picture 3
    * One scarf, long enough for two.
    !picture off
  `,

  star: [
    String.raw`
      * A paper star spins on its thread.
      <???> She cut these out one by one.\! Eight of them, so far.
      <???> She says one day there'll be enough to fill the whole ceiling.
    `,
    String.raw`
      * The star turns slowly, catching the light.
      <???> You like stars, don't you?\! The real ones.\! The ones with names and distances and numbers you can actually explain.
      <???> She loves listening to you explain them.\! Even when she gets lost halfway through.
    `,
    String.raw`
      * A small star, swaying.
      <???> Make a wish, if you want.
      <???> I won't tell anyone.
    `,
    String.raw`
      * The star bumps gently into its neighbor.
      <???> "\c[11]Starlight\c[0]."\! That's your song, isn't it?
    `,
    String.raw`
      * The stars sway together, like they're breathing.
    `
  ],

  bigplant: String.raw`
    * A big leafy plant in a pink pot.\! Its leaves are wide enough to hide behind.
    <???> She wanted the room to feel alive.\! Things that grow.\! Things that need a little care every day.
    <???> Like people do.
    @again
    * The leaves rustle, even though there's no wind.
  `,

  tallplant: String.raw`
    * A tall plant, reaching for the ceiling.
    <???> This one never stops trying to get taller.
    <???> It reminds her of you.\! Always learning.\! Always reaching for something new.
    @again
    * It's still reaching.
  `,

  bush: String.raw`
    * A round, soft-looking plant.\! It looks like it would be nice to hug.
    <???> ...
    <???> Please don't hug the plant.
    @again
    * You resist the urge to hug the plant.
  `,

  hanging: String.raw`
    * A plant hangs from the ceiling.\! Its vines spill down like a slow green waterfall.
    <???> The vines grow down a little more every week.\! One day they'll reach the floor.
    <???> Some things just take time.\! That's okay.
    @again
    * The vines sway.\! They're a little longer than you remember.
  `,

  smallplant: String.raw`
    * A tiny plant in a tiny pot.
    <???> It's small, but it's trying.\! That counts for a lot here.
    @again
    * It's doing its best.
  `,

  cushion: String.raw`
    * Two cushions on the rug, side by side.
    <???> Two of them.\! Of course.
    <???> She hasn't made a room with only one seat in it.\! Not since you.
    @again
    * The cushions are still warm.
  `
};

export const labels = {
  moon: 'the moon',
  star: 'a paper star',
  photo0: 'a photo',
  photo1: 'a photo',
  photo2: 'a photo',
  photo3: 'a photo',
  bigplant: 'a big plant',
  tallplant: 'a tall plant',
  bush: 'a round plant',
  hanging: 'a hanging plant',
  smallplant: 'a tiny plant',
  cushion: 'the cushions'
};

export const memories = ['intro', 'books', 'boxes', 'plant', 'computer', 'cat', 'window', 'moon', 'photo0', 'photo1', 'photo2', 'photo3', 'star', 'bigplant', 'tallplant', 'bush', 'hanging', 'smallplant', 'cushion', 'ending'];
