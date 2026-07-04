const jsonFile = "./CalendarDates.json";
const calendarID = "";
const myTimezone = "";

import { google } from "googleapis";
import fs from "fs";

function getDate() {
  let newDate = new Date();
  let year = newDate.getFullYear();
  let month = newDate.getMonth() + 1;
  let day = newDate.getDate();
  let fullDate = `${year}/${month}/${day}`;
  return fullDate;
}

function getTime() {
  let newDate = new Date();
  let hours = newDate.getHours();
  let minutes = newDate.getMinutes();
  let seconds = newDate.getSeconds();
  let fullTime = `${hours}:${minutes}:${seconds}`;
  return fullTime;
}

export async function getAnnouncement() {
  let findAnnouncements = await getEntry("getannouncements", "", "", "", "");
  if (findAnnouncements) {
    console.log(`${getDate()} ${getTime()} | Trip announcements were found and posted to the Discord.`);
    return findAnnouncements;
  }
  else {
    console.log(`${getDate()} ${getTime()} | Checked if any trip announcements have to be made but none were found.`);
    return false;
  }
}

function checkDate(startdate, enddate) {
  if (enddate === "") {
    enddate = getDate();
  }

  let startReplace = startdate.replace(/[./]/g, '-');
  let newStart = new Date(startReplace);
  let [startYear, startMonth, startDay] = startReplace.split("-");
  let endReplace = enddate.replace(/[./]/g, '-');
  let newEnd = new Date(endReplace);
  let [endYear, endMonth, endDay] = endReplace.split("-");

  if (isNaN(newStart.getTime()) || isNaN(newEnd.getTime())) { return false; }

  if (newStart.getFullYear() !== Number(startYear) || newStart.getMonth() + 1 !== Number(startMonth) || newStart.getDate() !== Number(startDay) || newStart.getFullYear() < 2026 || newStart > newEnd) { return false; }
  if (newEnd.getFullYear() !== Number(endYear) || newEnd.getMonth() + 1 !== Number(endMonth) || newEnd.getDate() !== Number(endDay) || newEnd.getFullYear() < 2026) { return false; }

  let formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: myTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  let dates = [formatter.format(newStart), formatter.format(newEnd)];
  return dates;
}

function authenticate() {
  return new google.auth.GoogleAuth({
    keyFile: "./GoogleAPIKey.json",
   scopes: [
      "https://www.googleapis.com/auth/calendar"
    ]
  });
}
const calendar = google.calendar({ version: 'v3', auth: authenticate() });

export async function getCalendarData (action, column, input, owner) {
  let dates;
  if (action === "add") {
    dates = await checkDate(input[0], input[1]);
  }
  else if (action === "edit" && column === "startdate") {
    let enddate = await getEntry("getdate", "", "", input, owner);
    if (!enddate) {
      console.log(`${getDate()} ${getTime()} | No end date found for entry! Entry possibly doesn't exist. Location:${input[0]}, Owner:${owner}.`);
      return false;
    }
    dates = await checkDate(input[1], enddate[1]);
  }
  else if (action === "edit" && column === "enddate") {
    let startdate = await getEntry("getdate", "", "", input, owner);
    if (!startdate) {
      console.log(`${getDate()} ${getTime()} | No end date found for entry! Entry possibly doesn't exist. Location:${input[0]}, Owner:${owner}.`);
      return false;
    }
    dates = await checkDate(startdate[0], input[1]);
  }
  else {
    dates = true;
  }

  if (!dates) {
    if (action === "add") {
      console.log(`${getDate()} ${getTime()} | Incorrect date format! Startdate:${input[0]} Enddate:${input[1]}.`);
      return false;
    }
    else if (action === "edit") {
      console.log(`${getDate()} ${getTime()} | Incorrect date format! ${input[1]}.`);
    return false;
    }
  }

  if (action === "add") {
    return await addEntry(dates, input, owner);
  }
  else if (action === "edit") {
    return await editEntry(dates, column, input, owner);
  }
  else if (action === "delete") {
    return await deleteEntry(input, owner);
  }
}

async function addEntry(dates, input, owner) {
  let action = await calendar.events.insert({
    calendarId: calendarID,
    resource: {
      summary: `${owner} -> ${input[2]}`,
      description: input[3],
      start: {
        dateTime: `${dates[0]}T00:00:00`,
        timeZone: myTimezone,
      },
      end: {
        dateTime: `${dates[1]}T00:00:00`,
        timeZone: myTimezone,
      },
    },
  });

  if (action) {
    let jsonData = [];
    if (fs.existsSync(jsonFile)) { jsonData = JSON.parse(fs.readFileSync(jsonFile, "utf8") || "[]"); }
    jsonData.push({
      startdate: dates[0],
      enddate: dates[1],
      location: input[2],
      description: input[3],
      owner: owner,
      eventid: action.data.id
    });
    fs.writeFileSync(jsonFile, JSON.stringify(jsonData, null, 2));
    console.log(`${getDate()} ${getTime()} | Entry successfully submitted! Startdate:${dates[0]}, Enddate:${dates[1]}, Location:${input[2]}, Owner:${owner}, Eventid:${action.data.id}, Description:${input[3]}.`);
    return true;
  }
  else {
    console.log(`${getDate()} ${getTime()} | Something went wrong with this entry. Startdate:${dates[0]}, Enddate:${dates[1]}, Location:${input[2]}, Owner:${owner}, Eventid:${action.data.id}, Description:${input[3]}.`);
    return false;
  }
}

async function getEntry(action, dates, column, input, owner) {
  let jsonData = [];
  if (fs.existsSync(jsonFile)) {
    jsonData = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
  }
  else {
    console.log(`${getDate()} ${getTime()} | jsonFile ${jsonFile} does not exist or does not have the right permissions!`);
    return false;
  }

  if (action === "getannouncements") {
    let foundAnnouncements = [];
    for (let i = jsonData.length -1; i >= 0; i--) {
      if (jsonData[i].startdate === checkDate(getDate(), "")[0]) {
        foundAnnouncements.push({
          startorend: "start",
          owner: jsonData[i].owner,
          location: jsonData[i].location
        });
      }
      else if (jsonData[i].enddate === checkDate(getDate(), "")[0]) {
        foundAnnouncements.push({
          startorend: "end",
          owner: jsonData[i].owner,
          location: jsonData[i].location
        });
      }
    }
    return foundAnnouncements;
  }
  else if (action === "getdate") {
    for (let i = jsonData.length -1; i >= 0; i--) {
      if (jsonData[i].owner === owner && jsonData[i].location === input[0]) {
        return [jsonData[i].startdate, jsonData[i].enddate];
      }
    }
  }
  else if (action === "edit") {
    for (let i = jsonData.length -1; i >= 0; i--) {
      if (jsonData[i].owner === owner && jsonData[i].location === input[0]) {
        if (column === "startdate") {
          jsonData[i].startdate = dates[0];
        }
        else if (column === "enddate") {
          jsonData[i].enddate = dates[1];
        }
       else if (column === "location") {
           jsonData[i].location = input[1];
        }
        else if (column === "description") {
          jsonData[i].description = input[1];
        }
        fs.writeFileSync(jsonFile, JSON.stringify(jsonData, null, 2), "utf8");
        return [jsonData[i].eventid, i, jsonData[i].startdate, jsonData[i].enddate];
      }
    }
  }
  else if (action === "delete") {
    for (let i = jsonData.length -1; i >= 0; i--) {
      if (jsonData[i].owner === owner && jsonData[i].location === input[0]) {
        let jsonDataEventID = jsonData[i].eventid;
        jsonData.splice(i, 1);
        fs.writeFileSync(jsonFile, JSON.stringify(jsonData, null, 2), "utf8");
        return jsonDataEventID;
      }
    }
  }
  else if (action === "getmonth") {
    let foundMonths = [];
    let currentDate = getDate().split("/")
    for (let i = jsonData.length -1; i >= 0; i--) {
      let searchedMonth = jsonData[i].startdate.split("-");
      if (currentDate[0] === searchedMonth[0] && dates === searchedMonth[1]) {
        if (dates === searchedMonth[1]) {
          foundMonths.push(jsonData[i]);
        }
      }
    }
    return foundMonths;
  }
  else if (action === "getuser") {
    let foundTrips = [];
    for (let i = 0; i < jsonData.length; i++) {
      if (jsonData[i].owner === owner) {
        foundTrips.push({
          location: jsonData[i].location,
          startdate: jsonData[i].startdate,
          enddate: jsonData[i].enddate,
          description: jsonData[i].description
        });
      }
    }
    if (foundTrips.length > 0) {
      return foundTrips;
    }
    else {
      return false;
    }
  }
  else if (action === "countdown") {
    for (let i = jsonData.length -1; i >= 0; i--) {
      if (jsonData[i].owner === owner) {
        return jsonData[i];
      }
    }
  }
}

async function editEntry(dates, column, input, owner) {
  let jsonData = await getEntry("edit", dates, column, input, owner);
  if (!jsonData) {
    console.log(`${getDate()} ${getTime()} | No location named ${input[4]} was found under user ${owner}.`);
    return false;
  }

  let edits = {};
  if (column === "startdate") {
    edits.start = {
      dateTime: `${dates[0]}T00:00:00`,
      timeZone: myTimezone,
    };
  }
  else if (column === "enddate") {
    edits.end = {
      dateTime: `${dates[1]}T00:00:00`,
      timeZone: myTimezone,
    };
  }
  else if (column === "location") {
    edits.summary = `${owner} -> ${input[1]}`
  }
  else if (column === "description") {
    edits.description= input[1];
  }
  let action = await calendar.events.patch({
    calendarId: calendarID,
    eventId: jsonData[0],
    requestBody: edits
  });

  if (action) {
    console.log(`${getDate()} ${getTime()} | Entry was successfully edited! Column:${column}, Owner:${owner}, Value:${input[1]}.`);
    return true;
  }
  else {
    console.log(`${getDate()} ${getTime()} | Something went wrong while editing this entry. Column:${column}, Owner:${owner}, Value:${input[1]}.`);
    return false;
  }

}

async function deleteEntry(input, owner) {
  let jsonData = await getEntry("delete", "", "", input, owner);
  try {
    let action = await calendar.events.delete({
      calendarId: calendarID,
      eventId: jsonData
    });
  } catch(error) { console.log(`${getDate()} ${getTime()} | There was an issue trying to delete entry Owner:${owner}, Value:${input[0]}. Message: ${error}.`);
    return false;
  }
  console.log(`${getDate()} ${getTime()} | Successfully deleted entry. Owner:${owner}, Value:${input[0]}.`);
  return true;
}

export async function getCalendarMonth(month) {
  let thisMonth;
  if (month === "january" || month === "jan" || month === "01" || month === "1") {
    thisMonth = await getEntry("getmonth", "01", "", "", "");
  }
  else if (month === "february" || month === "feb" || month === "02" || month === "2") {
    thisMonth = await getEntry("getmonth", "02", "", "", "");
  }
  else if (month === "march" || month === "mar" || month === "03" || month === "3") {
    thisMonth = await getEntry("getmonth", "03", "", "", "");
  }
  else if (month === "april" || month === "apr" || month === "04" || month === "4") {
    thisMonth = await getEntry("getmonth", "04", "", "", "");
  }
  else if (month === "may" || month === "05" || month === "5") {
    thisMonth = await getEntry("getmonth", "05", "", "", "");
  }
  else if (month === "june" || month === "jun" || month === "06" || month === "6") {
    thisMonth = await getEntry("getmonth", "06", "", "", "");
  }
  else if (month === "july" || month === "jul" || month === "07" || month === "7") {
    thisMonth = await getEntry("getmonth", "07", "", "", "");
  }
  else if (month === "august" || month === "aug" || month === "08" || month === "8") {
    thisMonth = await getEntry("getmonth", "08", "", "", "");
  }
  else if (month === "september" || month === "sep" || month === "09" || month === "9") {
    thisMonth = await getEntry("getmonth", "09", "", "", "");
  }
  else if (month === "october" || month === "oct" || month === "10") {
    thisMonth = await getEntry("getmonth", "10", "", "", "");
  }
  else if (month === "november" || month === "nov" || month === "11") {
    thisMonth = await getEntry("getmonth", "11", "", "", "");
  }
  else if (month === "december" || month === "dec" || month === "12") {
    thisMonth = await getEntry("getmonth", "12", "", "", "");
  }
  else {
    console.log(`${getDate()} ${getTime()} | getCalendarMonth(${month}) is not a valid month.`);
    return false;
  }
  if (thisMonth.length !== 0) {
    return thisMonth;
  }
  else {
    return false;
  }
}

export async function getCalendarUser(username) {
  let getTrips = await getEntry("getuser", "", "", "", username);
  if (getTrips.length > 0) {
    return getTrips;
  }
  else {
    return false;
  }
}
/*
export async function getCountdown(username) {
  let getTrip = await getEntry("countdown", "", "", "", username);

  if (getTrip !== "") {
    let today = await checkDate(getDate(), "")[0].split("-");
    let trip = new Date(getTrip.startdate);
    let years = trip.getFullYear() - today[0];
    let months = trip.getMonth() - today[1];
    let days = trip.getDate() - today[2];

    let tokyoBananas = (years / 52) + (months / 4) + (days / 0.1429);

    if (days < 0) {
      months--;
      let previousMonth = new Date(trip.getFullYear(), trip.getMonth(), 0);
      days += previousMonth.getDate();
    }

    if (months < 0) {
      years--;
      months += 12;
    }


    if (years < 0 || months < 0 || days < 0) {
      return {
        when: "past",
        location: getTrip.location,
        date: getTrip.startdate
      }
    }
    else if (getTrip.startdate === today.join("-")) {
      return {
        when: "today",
        location: getTrip.location,
      };
    }
    else {
      return {
        when: "future",
        location: getTrip.location,
        date: getTrip.startdate,
        years: years,
        months: months,
        days: days,
        tokyobananas: tokyoBananas
      };
    }
  }
  else {
    return false;
  }
}
*/

export async function getCountdown(username) {
  let getTrip = await getEntry("countdown", "", "", "", username);

  if (getTrip && getTrip !== "") {
    // 1. Parse both dates properly
    let todayStr = await checkDate(getDate(), "")[0]; // Format: "YYYY-MM-DD"
    let today = new Date(todayStr + "T00:00:00");     // Force local midnight
    let trip = new Date(getTrip.startdate + "T00:00:00");

    // 2. Check if the trip is today or in the past
    if (getTrip.startdate === todayStr) {
      return {
        when: "today",
        location: getTrip.location,
      };
    }

    let msDifference = trip - today;

    if (msDifference < 0) {
      return {
        when: "past",
        location: getTrip.location,
        date: getTrip.startdate
      };
    }

    // 3. Calculate Total Days Remaining
    let totalDays = Math.ceil(msDifference / (1000 * 60 * 60 * 24));

    // 4. Calculate Tokyo Bananas (Total Weeks remaining)
    // 1 day = 0.1429 of a week. Multiplying total days gives total weeks perfectly.
    let tokyoBananas = totalDays * 0.1429; 

    // 5. Breakdown into Years, Months, Days accurately
    let years = trip.getFullYear() - today.getFullYear();
    let months = trip.getMonth() - today.getMonth();
    let days = trip.getDate() - today.getDate();

    // Handle calendar borrowing logic safely
    if (days < 0) {
      months--;
      // Get total days in the previous month
      let previousMonth = new Date(trip.getFullYear(), trip.getMonth(), 0);
      days += previousMonth.getDate();
    }

    if (months < 0) {
      years--;
      months += 12;
    }

    return {
      when: "future",
      location: getTrip.location,
      date: getTrip.startdate,
      years: years,
      months: months,
      days: days,
      tokyobananas: Number(tokyoBananas.toFixed(2)) // Keeps it clean (e.g., 14.29)
    };
  } else {
    return false;
  }
}
