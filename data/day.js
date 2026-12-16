/* Daily schedule page (#day, #day-before, #day-full): what each part of the day asks of kids, the executive functioning
   skills in it, and how staff can support them (Dec 15 2026). Times come from the sample schedules on the Requirements page.
   ef names match data/reference.js. cats = category numbers whose lesson plans fit that block when they share a skill; any = categories that always fit. */
window.YCH_DAY={
blocks:{
 arrive:{ef:["Stress Tolerance","Emotional Control","Organization"],sel:"B1.1, E4.3",
  ask:"Kids are switching from one place to another. Some arrive hungry, tired or still upset about something.",
  sup:["Greet each child by name and keep arrival the same every day.","Post the steps with pictures: bag away, sign in, wash hands, snack.","Do a quick feelings check, like thumbs up, sideways or down. Follow up quietly.","Give a few quiet minutes before asking for anything hard."],
  say:"Glad you're here. Bag first, then hands. What kind of day was it?",cats:[],
  tools:[["Picture schedules and timers","https://cap136.github.io/VisualsStudio/"],["Breathing tools","https://cap136.github.io/thrive/#strategy-breath"]]},
 circle:{ef:["Response Inhibition","Working Memory","Metacognition"],sel:"D1.1, A1.1",
  ask:"Kids have to wait for a turn, listen, and hold on to what they want to say.",
  sup:["Keep it short: about 10 to 15 minutes.","Teach the skill of the week, then name one time today they'll use it.","Use something to hold for turns, and let kids pass.","Let kids who need to move stand, hold a fidget or sit on the edge."],
  say:"Our skill is stop and think. When might you need it in the gym?",cats:[5,6,7],
  tools:[["Building order for skills","#ref"],["Ways to talk about it","https://cap136.github.io/thrive/#talk"],["Get to Know Me questions","https://cap136.github.io/GetToKnowMe/"]]},
 active:{ef:["Response Inhibition","Flexibility","Emotional Control"],sel:"D3.1, B1.3",
  ask:"Kids have to stop on a signal, handle losing, and change plans when the game changes.",
  sup:["Teach one stop signal and practice it before the game starts.","Say the Plan B before it's needed: what we'll do if it rains, or if your turn gets skipped.","Play games where no one is out, and make the teams for them.","Set up a calm spot where kids can take a break and come right back."],
  say:"Freeze! Nice stopping. If your team doesn't win, what can you say?",cats:[7],any:[9],
  tools:[["Attention-shifting tools","https://cap136.github.io/thrive/#strategy-shift"],["Physical activity rules","#req-move"]]},
 homework:{ef:["Task Initiation","Sustained Attention","Time Management"],sel:"B2.3, A3.2",
  ask:"Kids have to start something hard at the end of a long day, then stick with it.",
  sup:["Start together: everyone takes out one thing and does the first problem.","Set a visual timer for short work times with a movement break in between.","Help kids choose the order: one quick thing first, then the hard one.","Post how to ask for help, so kids don't get stuck waiting."],
  say:"What's the first tiny step? Do just that, and I'll come check.",cats:[5],
  tools:[["Visual timers","https://cap136.github.io/VisualsStudio/"],["Adapted worksheets (made4u)","https://cap136.github.io/made4u/"]]},
 centers:{ef:["Planning / Prioritizing","Goal-Directed Persistence","Flexibility"],sel:"B2.3, E3.3",
  ask:"Kids have to pick something, make a plan, share materials and keep going when it doesn't work.",
  sup:["Ask for a plan first: what will you make, and what do you need?","Put picture steps at centers that have more than 2 steps.","Give a warning at 10 minutes and again at 5.","Have a spot to save unfinished work, so stopping isn't the end of it."],
  say:"Plan A didn't work. What's one thing you could change?",cats:[1,2,3,4,6,8],
  tools:[["Picture recipes for activities","https://cap136.github.io/ActivityRecipes/"],["Activity Planner","https://cap136.github.io/ActivityPlanner/"]]},
 cleanup:{ef:["Organization","Task Initiation","Metacognition"],sel:"C2.3, E4.3",
  ask:"Kids have to stop something fun, put things where they go, and get ready for another change.",
  sup:["Give each child one clear job instead of saying \"clean up.\"","Label bins with pictures, and post a photo of what done looks like.","Use the same clean-up song or timer every day.","End with one question: what helped you today?"],
  say:"You have blocks, you have markers. Show me what done looks like.",cats:[],
  tools:[["Timers and clean-up visuals","https://cap136.github.io/VisualsStudio/"],["Looking-ahead tools","https://cap136.github.io/thrive/#strategy-fwd"]]},
 meal:{ef:["Response Inhibition","Organization"],sel:"D1.1, A4.3",
  ask:"Kids have to wait, use table manners, and manage their own food and trash.",
  sup:["Use a handwashing line with spots to stand on.","Keep the order the same: wash, sit, eat, trash, wipe.","Put a question on each table, so waiting is easier.","Give quiet seating to kids who get overwhelmed by noise."],
  say:"While we wait, find out one new thing about the person next to you.",cats:[],
  tools:[["Get to Know Me questions","https://cap136.github.io/GetToKnowMe/"],["Food and allergy card","#lanyards"]]},
 quiet:{ef:["Emotional Control","Sustained Attention"],sel:"B1.3, A1.3",
  ask:"Kids have to slow their bodies down and stay with something quiet.",
  sup:["Dim the lights and lower your own voice first.","Offer 3 quiet choices, not just one.","Start with a short breathing or stretching activity everyone does.","Let kids be near others without having to talk."],
  say:"Your body has been busy. Which quiet choice feels good right now?",cats:[7],
  tools:[["Breathing tools","https://cap136.github.io/thrive/#strategy-breath"],["Calm tools by strategy","https://cap136.github.io/thrive/#strategies"]]},
 project:{ef:["Planning / Prioritizing","Working Memory","Goal-Directed Persistence"],sel:"B2.3, E1.2",
  ask:"Kids have to follow several steps, work as a team, and stay with a longer project.",
  sup:["Show a finished example, then the steps one at a time.","Have kids say the steps back before they start.","Stop halfway: what's done, what's left, and how much time is there?","Give teams jobs, so everyone has a part."],
  say:"Tell me the steps in your own words. What comes first?",cats:[10,3,4,1],
  tools:[["Picture recipes for activities","https://cap136.github.io/ActivityRecipes/"],["Activity Planner","https://cap136.github.io/ActivityPlanner/"]]},
 small:{ef:["Working Memory","Response Inhibition"],sel:"D1.1, D2.2",
  ask:"Kids have to remember the rules, take turns and include others.",
  sup:["Teach the rules in 3 steps or fewer, then play a practice round.","Keep groups small, so waits are short.","Pair a child who knows the game with one who's new.","Leave the rules out in pictures."],
  say:"What are the 3 rules? Great, let's try a practice round.",cats:[2,5,6],
  tools:[["Social stories","https://cap136.github.io/SocialStoryBuilder/"]]}
},
days:[
 {id:"",name:"After-care",when:"3:15 to 6:00",rows:[
  ["3:15-3:35","Arrival, handwashing and snack","arrive"],["3:35-3:50","Community circle","circle"],["3:50-4:30","Active play, outdoors or gym","active"],["4:30-5:05","Homework and quiet reading","homework"],["5:05-5:45","Choice centers","centers"],["5:45-6:00","Clean-up and pickup","cleanup"]]},
 {id:"before",name:"Before-care",when:"6:30 to 8:30",rows:[
  ["6:30-7:30","Arrival, breakfast and quiet choice","arrive"],["7:30-7:50","Small-group activity or game","small"],["7:50-8:10","Movement burst","active"],["8:10-8:30","Clean-up, check-in and off to school","cleanup"]]},
 {id:"full",name:"Full day or School Days Out",when:"7:00 to 6:00",rows:[
  ["7:00-9:00","Arrival, breakfast and quiet choice","arrive"],["9:00-9:20","Morning meeting","circle"],["9:20-10:15","Outdoor play","active"],["10:15-11:30","Project block","project"],["11:30-12:15","Lunch and handwashing","meal"],["12:15-1:00","Quiet time","quiet"],["1:00-2:00","Choice centers, field trip or guest","centers"],["2:00-2:15","Snack","meal"],["2:15-3:15","Outdoor or gym games","active"],["3:15-5:15","Centers, clubs and small-group games","centers"],["5:15-6:00","Clean-up, reflection and pickup","cleanup"]]}
]};
