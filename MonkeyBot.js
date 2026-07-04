const botToken = "";
const eventChannelID = "";
const mapCategories = ["accommodation", "area", "bar", "bath", "cafe", "landmark", "museum", "nature", "religious", "restaurant", "shop", "themepark"];
const commandlistLink = "";
const mapsheetLink = ""
const mapLink = ""
const calendarLink = ""

import { ChannelType, Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { getMapData } from "./GoogleSheetsAPI.js";
import { getAnnouncement, getCalendarData, getCalendarMonth, getCalendarUser, getCountdown } from "./GoogleCalendarAPI.js";
import { getDaysCheckedIn, checkIn, checkOut, whoIsIn, whereIs } from "./CheckIn.js";

let args;
let message;

const client = new Client({ intents: [GatewayIntentBits.DirectMessages, GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent ], partials: [ Partials.Channel, Partials.Message ] });
client.once(Events.ClientReady, (readyClient => {
  console.log(`The bot is ready! Logged in as ${readyClient.user.tag}.`);
}));
client.login(botToken);

async function announcement() {
  setInterval(async() => {
    let channel = await client.channels.fetch(eventChannelID);
    let announcements = "";
    let action = await getAnnouncement();
    if (action && action.length > 0) {
      for (let i = 0; i < action.length; i++) {
        if (action[i].startorend === "start") {
          announcements += `\n${action[i].owner}'s trip to ${action[i].location} is starting today!`;
        }
        else if (action[i].startorend === "end") {
          announcements += `\n${action[i].owner}'s trip to ${action[i].location} is ending today.`;
        }
      }
      await channel.send(announcements);
    }
  }, 1000 * 60 * 60 * 24); // 24 hours
}
announcement();

async function daysCheckedIn() {
  setInterval(async() => {
    let channel = await client.channels.fetch(eventChannelID);
    let action = await getDaysCheckedIn();
    if (action && action.length > 0) {
      await channel.send(`${action.username} was automatically checked out from ${action.location}, ${action.country} after 7 days.`);
    }
  }, 1000 * 60 * 60 * 24); // 24 hours
}
daysCheckedIn();

client.on('messageCreate', async (msg) => {
  message = msg;

  if (message.author.bot) { return false; }

  if (message.mentions.users.has(client.user.id)) {
    args = message.content.match(/(?:[^\s"]+|"[^"]*")+/g);
    args.shift();

    if (args[0] !== undefined) { args[0] = args[0].toLowerCase(); }
    if (args[1] !== undefined) { args[1] = args[1].toLowerCase(); }
    if (args[2] !== undefined) { args[2] = args[2].toLowerCase(); }

    selection();
  }
});

function selection() {
  if (args[0] === "help" || args[0] === "h" || args[0] === "?") {
    help();
  }
  else if (args[0] === "commands" || args[0] === "command" || args[0] === "c") {
    commands();
  }
  else if (args[0] === "map" || args[0] === "sheet") {
    if (args[1] === "add") {
      mapAdd();
    }
    else if (args[1] === "add-coordinates") {
      mapAddcoordinates();
    }
    else if (args[1] === "edit" || args[1] === "change") {
      mapEdit();
    }
    else if (args[1] === "delete" || args[1] === "remove") {
      mapDelete();
    }
    else {
      message.reply(`${message.author} Sorry, I'm not able to help you "${args[1]}" any map locations!`);
      return false;
    }
  }
  else if (args[0] === "calendar" || args[0] === "date") {
    if (args[1] === "add") {
      calendarAdd();
    }
    else if (args[1] === "edit" || args[1] === "change") {
      calendarEdit();
    }
    else if (args[1] === "delete" || args[1] === "remove") {
      calendarDelete();
    }
    else if (args[1] === "month") {
      calendarMonth();
    }
    else if (args[1] === "user") {
      calendarUser();
    }
  }
  else if (args[0] === "countdown" || args[0] === "tokyobananas" || args === "tokyobanana") {
    countdown();
  }
  else if (args[0] === "checkin" || args[0] === "checkout" || args[0] === "whoisin" || args[0] === "whosin" || args[0] === "whereis") {
    checkin();
  }
  else if (args[0] === "testannounce") {
    announcement();
  }
  else if (args[0] === "") {
    message.reply(`${message.author} Did you mean to send me something?.`);
  }
  else {
    message.reply(`${message.author} Sorry, not sure what you mean with "${args.join(" ")}".`);
  }
}

function help() {
  message.reply(`${message.author} Hi! My current commands let you submit travel dates for the community calendar, request trip information, check in to locations, and check how much time (and how many Tokyo bananas!) are left until your or someone else's trip. Be aware that information shared with me is public and therefore technically visible to anyone who wants to see it, so be careful with sharing personal information. If you want to edit or delete an entry you can do so though. In case of anything, feel free to ping Moerkoet! For help with commands, please ping me with the text "commands".`);
}

function commands() {
  message.reply(`${message.author} Here are all my current commands! Make sure to tag me for your command to be heard. Date formats are primarily in YYYY-MM-DD (months and days can have one digit). If an argument includes a space like when there are two words or more, put them between double quotations. The arguments between parentheses shown below are optional. For a more in depth explanation of the commands, have a look [here](<${commandlistLink}>).

  calendar add <startdate> <enddate> <location> (<description>)
  calendar edit startdate/enddate/location/description <location> <newvalue>
  calendar delete <location>
  calendar month <month>
  calendar user <user>

  checkin <location> (<country>)
  checkout
  whoisin <location>
  whereis <username>

  tokyobananas (<name>)
  countdown (<name>)
  `)
}

async function mapAdd() {
  if (args.length !== 4 && args.length !== 5) {
    message.reply(`${message.author} I need 4 or 5 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  if (!mapCategories.includes(args[3])) {
    message.reply(`${message.author} "${args[3]}" is not a recognized map category!`);
    return false;
  }

  let input = [args[2], args[3]];
  if (args[4] === undefined) { args[4] = ""; }
  input.push(args[4]);

  let action = await getMapData("add", "", input, message.author.username)
  if (action) {
      message.reply(`${message.author} "${args[2]}" has been added to the [map sheet](<${mapsheetLink}>) and will be added to the [map](<${mapLink}>) soon!`);
  }
  else {
    message.reply(`${message.author} "${args[2]}" could not be added. Could you please check if it was spelled correctly?`);
    return false;
  }
}

async function mapAddcoordinates() {
  if (args.length !== 5 && args.length !== 6) {
    message.reply(`${message.author} I need 5 or 6 arguments but you gave me ${args.length}! Did you forget some space or double quotations? Make sure the coordinates don't have a space between them, the expected format is approximately: 35.8417,140.2001 (the length can be different).`);
    return false;
  }

  if (!mapCategories.includes(args[3])) {
    message.reply(`${message.author} "${args[3]}" is not a recognized map category!`);
    return false;
  }

  let input = [args[2], args[3], args[4]];
  if (args[5] === undefined) { args[5] = ""; }
  input.push(args[5]);

  let action = await getMapData("add-coordinates", "", input, message.author.username)
  if (action) {
    message.reply(`${message.author} "${args[2]}" has been added to the [map sheet](<${mapsheetLink}>) and will be added to the [map](<${mapLink}>) soon!`);
  }
  else {
    message.reply(`${message.author} "${args[2]}" could not be added. Could you please double check your coordinates?`);
    return false;
  }
}

async function mapEdit() {
  if (args.length !== 5) {
    message.reply(`${message.author} I need 5 arguments but you gave me ${args.length}! Did you forget some space or double quotations? If you are editing coordinates, make sure they don't have a space between them. The expected format is approximately: 35.84176107541333,140.20016831504086`);
    return false;
  }

  if (args[2] !== "name" && args[2] !== "category" && args[2] !== "coordinates" && args[2] !== "description") {
    message.reply(`${message.author} "${args[2]}" is not something you can edit!`);
    return false;
  }

  if (args[2] === "category" && !mapCategories.includes(args[4])) {
    args[4] = args[4].toLowerCase();
    if (!mapCategories.includes(args[4])) {
      message.reply(`${message.author} "${args[4]}" is not a recognized map category!`);
      return false;
    }
  }

  let input = [args[3], args[4]];

  let action = await getMapData("edit", args[2], input, message.author.username);
  if (action) {
    message.reply(`${message.author} The ${args[2]} of "${args[3]}" has been changed to "${args[4]}" on the [map sheet](<${mapsheetLink}>) and will be visible on the [map](<${mapLink}>) soon!`);
  }
  else {
    if (args[2] === "name") {
      message.reply(`${message.author} I'm not able to find a location named "${args[4]}". Please check the spelling and try again!`);
    }
    else if (args[2] === "coordinates") {
      message.reply(`${message.author} I can't match the coordinates "${args[4]}" to any existing location. Try zooming in to the location as much as possible before copying them!`);
    }
    else {
      message.reply(`${message.author} I could not find anything created by you named "${args[3]}"!`);
    }
  }
}

async function mapDelete() {
  if (args.length !== 3) {
    message.reply(`${message.author} I need 3 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  let input = [args[2]];

  let action = await getMapData("delete", "name", input, message.author.username);
  if (action) {
    message.reply(`${message.author} Your entry of "${args[2]}" has been deleted from the [map sheet](<${mapsheetLink}>). If it was already published to the [map](<${mapLink}>) it will be deleted from there soon!`);
  }
  else {
    message.reply(`${message.author} I could not find anything created by you named "${args[2]}"!`);
  }
}

async function calendarAdd() {
  if (args.length !== 5 && args.length !== 6) {
    message.reply(`${message.author} I need 5 or 6 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  let input = [args[2], args[3], args[4]];
  if (args[5] === undefined) { args[5] = ""; }
  input.push(args[5]);

  let action = await getCalendarData("add", "", input, message.author.username);
  if (action) {
    message.reply(`${message.author} Your trip to "${args[4]}" has been added to the [calendar](<${calendarLink}>)!`);
  }
  else {
    message.reply(`${message.author} Sorry, your trip to "${args[4]}" could not be added. Could you please check your date format? (YYYY/MM/DD) (months and days can have single digits). Start date must be before the end date.`);
  }
}

async function calendarEdit() {
  if (args.length !== 5) {
    message.reply(`${message.author} I need 5 or 6 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  let input = [args[3], args[4]]

  let action = await getCalendarData("edit", args[2], input, message.author.username);
  if (action) {
    message.reply(`${message.author} The ${args[2]} of your trip to ${args[3]} has been successfully edited to "${args[4]}" in the [calendar](<${calendarLink}>)!`);
  }
  else {
    if (args[2] === "startdate" || args[2] === "enddate") {
      message.reply(`${message.author} Your ${args[2]} edit to calendar entry "${args[3]}" could not be made. Is the location spelled correctly? Otherwise could you please check your date format? (YYYY/MM/DD) (months and days can have single digits). Start date must be before the end date.`);
    }
    else {
      message.reply(`${message.author} Your ${args[2]} edit to calendar entry "${args[3]}" could not be made. Did you maybe misspell the location name?`);
    }
  }
}

async function calendarDelete() {
  if (args.length !== 3) {
    message.reply(`${message.author} I need 3 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  let input = [args[2]];

  let action = await getCalendarData("delete", "", input, message.author.username);
  if (action) {
    message.reply(`${message.author} Your calendar entry "${args[2]}" has been successfully deleted from the [calendar](<${calendarLink}>)!`);
  }
  else {
    message.reply(`${message.author} Your calendar entry "${args[2]}" could not be deleted. Did you maybe misspell the location name?`);
  }
}

async function calendarMonth() {
  if (args.length !== 3) {
    message.reply(`${message.author} I need 3 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  let action = await getCalendarMonth(args[2]);
  if (action && action.length > 0) {
    let trips = "";
    for (let i = 0; i < action.length; i++) {
      trips += `\n- ${action[i].owner} | ${action[i].location} | ${action[i].startdate} | ${action[i].enddate} | ${action[i].description}`
    }
    message.reply(`${message.author} The following trips are happening in ${args[2]}: ${trips}`);
  }
  else {
    message.reply(`${message.author} I could not find anything happening in the month "${args[2]}". Either there is no trips scheduled or the month name is written incorrectly. Format examples are: january, jan, 01, 1.`);
  }
}

async function calendarUser() {
  if (args.length !== 3) {
    message.reply(`${message.author} I need 3 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  let action = await getCalendarUser(args[2]);
  if (action && action.length > 0) {
    let trips = "";
    for (let i = 0; i < action.length; i++) {
      trips += `\n- ${action[i].location} | ${action[i].startdate} | ${action[i].enddate} | ${action[i].description}`;
    }
    message.reply(`${message.author} Here are all the trips submitted by ${args[2]}! ${trips}`);
  }
  else {
    message.reply(`${message.author} I could not find any submitted trips for "${args[2]}"!`);
  }
}

async function countdown() {
  let action;
  let targetUser;

  if (args.length === 1) {
    targetUser = message.author.username;
  }
  else if (args.length === 2) {
    targetUser = args[1];
  }
  else {
    message.reply(`${message.author} I need 1 or 2 arguments but you gave me ${args.length}! Did you forget some space or double quotations?`);
    return false;
  }

  action = await getCountdown(targetUser);
  if (action && args[1]) {
    if (action.when === "future") {
      message.reply(`${message.author} ${targetUser}'s trip to ${action.location} on ${action.date} is in ${action.years} years, ${action.months} months, and ${action.days} days. That's only ${action.tokyobananas} Tokyo Bananas left to go! :tokyo_tower::banana:`);
    }
    else if (action.when === "past") {
      message.reply(`${message.author} ${targetUser}'s last trip was to ${action.location} on ${action.date}. They haven't added any trips since!`);
    }
    else if (action.when === "today") {
      message.reply(`${message.author} ${targetUser}'s trip to ${action.location} is today. That is 0 Tokyo Bananas to go! Enjoy the trip!`);
    }
  }
  else if (action) {
    if (action.when === "future") {
      message.reply(`${message.author} Your trip to ${action.location} on ${action.date} is in ${action.years} years, ${action.months} months, and ${action.days} days. You only have ${action.tokyobananas} Tokyo Bananas left to go! :tokyo_tower::banana:`);
    }
    else if (action.when === "past") {
      message.reply(`${message.author} Your last trip was to ${action.location} on ${action.date}. You haven't added any trips since!`);
    }
    else if (action.when === "today") {
      message.reply(`${message.author} Your trip to ${action.location} is today. That is 0 Tokyo Bananas to go! Enjoy your trip!`);
    }
  }
  else {
    message.reply(`${message.author} I could not find any trips in the future or past for user "${targetUser}".`);
  }
}

async function checkin() {
  let action;
  let countryMessage = [];
  let locationMessage = [];

  if (args[0] === "checkin" && args.length === 2 || args.length === 3) {
    if (args[2] === undefined) {
      args[2] = "japan";
    }

    action = await checkIn(args[1], args[2], message.author.username);
    if (action) {
      for (let i = 0; i < action.length; i++) {

        let getCountry = await whoIsIn(args[2], message.author.username);

        if (getCountry) {
          countryMessage = `These travelers are also in ${args[2]}: ${getCountry.join(", ")}.`;
        }
        else {
          countryMessage = "";
        }

        let getLocation = await whoIsIn(args[1], message.author.username);

        if (getLocation) {
          locationMessage = `These travelers are also in ${args[1]}: ${getLocation.join(", ")}.`;
        }
        else {
          locationMessage = "";
        }
      }

      message.reply(`${message.author} You are now checked in to ${args[1]}, ${args[2]}! You will be automatically checked out in 7 days. ${countryMessage} ${locationMessage}`);
    }
    else {
      message.reply(`${message.author} Something went wrong.`);
      return false;
    }
  }
  else if (args[0] === "checkout" && args.length === 1) {
    action = await checkOut(message.author.username);
    if (action) {
      message.reply(`${message.author} You are now checked out from ${action.location}, ${action.country}!`);
    }
    else {
      message.reply(`${message.author} Something went wrong.`);
      return false;
    }
  }
  else if (args[0] === "whoisin" || args[0] === "whosin" && args.length === 2) {
    action = await whoIsIn(args[1], message.author.username);
    if (action) {
      message.reply(`${message.author} These travelers are currently checked in to ${args[1]}: ${action.join(", ")}.`);
    }
    else {
      message.reply(`${message.author} There is currently no one (else) checked in to "${args[1]}".`);
    }
  }
  else if (args[0] === "whereis" && args.length === 2) {
    action = await whereIs(args[1]);
    if (action) {
      message.reply(`${message.author} ${args[1]} checked in to ${action.location}, ${action.country} ${action.days} days ago.`);
    }
    else {
      message.reply(`${message.author} There is currently no one called "${args[1]}" checked in to any location.`);
    }
  }
  else {
    message.reply(`${message.author} I need 1-3 arguments but you gave me ${args.length} (somehow the wrong amount)! Did you forget some space or double quotations?`);
    return false;
  }
}
