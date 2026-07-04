import { google } from "googleapis";
const ssID = "";
const ssN = "";
const gID = "0";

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


function authenticate() {
  return new google.auth.GoogleAuth({
    keyFile: "./GoogleAPIKey.json",
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
  });
}

async function getSheets() {
  return google.sheets({
    version: "v4",
    auth: await authenticate().getClient()
  });
}
const gottenSheets = await getSheets();

async function getCoordinates(input) {
  let fetchCoordinates = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(input)}`, {
      headers: {
        "User-Agent": "MonkeyBot/1.0"
      }
    }
  );
  let toJson = await fetchCoordinates.json();
  if (toJson.length > 0) {
    return {
      latitude: parseFloat(toJson[0].lat),
      longitude: parseFloat(toJson[0].lon)
    };
  }
  else {
    console.log(`${getDate()} ${getTime()} | Coordinates for ${input} could not be found.`);
    return false;
  }
}

async function checkCoordinates(input) {
  let coordinates = input.split(",");
  let fetchCoordinates = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coordinates[0]}&lon=${coordinates[1]}`, {
      headers: {
        "User-Agent": "MonkeyBot/1.0"
      }
    }
  );
  let toJson = await fetchCoordinates.json();
  if (!(toJson && toJson.display_name)) {
    console.log(`${getDate()} ${getTime()} | Coordinates ${input} could not be found.`);
    return false;
  }
  else {
    return true;
  }
}

export async function getMapData(action, column, input, owner) {
  //input[0] = name
  //if action === add, input[1] = category, input[2] = description
  //if action === add-coordinates, input[1] = category, input[2] = coordinates, input[3] = description
  //if action === edit or delete, input[1] = category, description, or coordinates
  let coordinates = "";
  if (action === "add") {
    coordinates = await getCoordinates(input[0]);
  }
  else if (action === "edit" && column === "name") {
    coordinates = await getCoordinates(input[1]);
  }
  else if (action === "add-coordinates") {
    coordinates = await checkCoordinates(input[2]);
    //return
  }
  else if (action === "edit" && column === "coordinates") {
    coordinates = await checkCoordinates(input[1]);
    //return
  }

  if (action === "add") {
    return await addRows(input, owner, coordinates);
  }
  else if (action === "add-coordinates") {
    return await addcoordinatesRows(input, owner)
  }
  else if (action === "edit") {
    return await editRows(input, column, owner, coordinates);
  }
  else if (action === "delete") {
    return await deleteRows(input, owner);
  }
}

async function addRows(input, owner, coordinates) {
  if (!coordinates) {
    console.log(`${getDate()} ${getTime()} | Coordinates not recognized.`);
    return false;
  }

  let action = await gottenSheets.spreadsheets.values.append({
    spreadsheetId: ssID,
    range: `${ssN}!A:G`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[
        input[0],
        coordinates.latitude,
        coordinates.longitude,
        input[1],
        input[2],
        owner,
        getDate()
      ]]
    }
  });

  if (action) {
    console.log(`${getDate()} ${getTime()} | New row has been added: Name:${input[0]}, Coordinates:${coordinates.latitude},${coordinates.longitude}, Category:${input[1]}, Description:${input[2]}, Owner:${owner}`);
    return true;
  }
  else {
    console.log(`${getDate()} ${getTime()} | New row could not be added: Name:${input[0]}, Coordinates:${coordinates.latitude},${coordinates.longitude}, Category:${input[1]}, Description:${input[2]}, Owner:${owner}`);
    return false;
  }
}

async function addcoordinatesRows(input, owner) {
  if (!coordinates) {
    console.log(`${getDate()} ${getTime()} | Coordinates not recognized.`);
    return false;
  }

  let coordinates = input[2].split(",");
  let action = await gottenSheets.spreadsheets.values.append({
    spreadsheetId: ssID,
    range: `${ssN}!A:G`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[
        input[0],
        coordinates[0],
        coordinates[1],
        input[1],
        input[3],
        owner,
        getDate()
      ]]
    }
  });

  if (action) {
    console.log(`${getDate()} ${getTime()} | New row has been added: Name:${input[0]}, Coordinates:${coordinates}, Category:${input[1]}, Description:${input[3]}`);
    return true;
  }
  else {
    console.log(`${getDate()} ${getTime()} | New row could not be added: Name:${input[0]}, Coordinates:${coordinates}, Category:${input[1]}, Description:${input[3]}`);
    return false;
  }
}

async function getRow(input, owner, column) {
  let action = await gottenSheets.spreadsheets.values.get({
    spreadsheetId: ssID,
    range: `${ssN}!A1:Z1000`
  });

  let rows = action?.data?.values || action?.values;
  if (!rows) { return false; }

  let headers = rows[0].map(h => h ? h.trim().toLowerCase() : "");
  let nameColumn = headers.indexOf("name");
  let ownerColumn = headers.indexOf("owner");

  let rowIndex = -1;

  for (let i = rows.length - 1; i >= 1; i--) {
    let row = rows[i];
    let rowName = row[nameColumn]?.trim().toLowerCase();
    let rowOwner = row[ownerColumn]?.trim().toLowerCase();

    let searchName = typeof input === "string" ? input.trim().toLowerCase() : input[0]?.trim().toLowerCase();

    if (rowName === searchName && rowOwner === owner.trim().toLowerCase()) {
      rowIndex = i;
      break;
    }
  }
  if (rowIndex === -1) {
    console.log(`${getDate()} ${getTime()} | Row could not be found: Name:${input} Owner:${owner}.`);
    return false;
  }
  console.log(`${getDate()} ${getTime()} | Row has been found: Name:${input} Owner:${owner}.`);
  return rowIndex + 1;
}

async function editRows(input, column, owner, coordinates) {
  let row = await getRow(input[0], owner, column);
  if (row === -1 || row === false) {
    console.log(`${getDate()} ${getTime()} | No such row found: Name:${input[0]} Owner:${owner}`);
    return false;
  }

  let edits = [];
    edits.push ({
      range: `${ssN}!G${row}`,
      values: [[getDate()]]
    });
  if (column === "name") {
    if (!coordinates) {
      console.log(`${getDate()} ${getTime()} | Coordinates not recognized.`);
      return false;
    }

    edits.push({
      range: `${ssN}!A${row}`,
      values: [[input[1]]]
    });
    edits.push({
      range: `${ssN}!B${row}`,
      values: [[coordinates.latitude]]
    });
    edits.push({
      range: `${ssN}!C${row}`,
      values: [[coordinates.longitude]]
    });
  }
  else if (column === "coordinates") {
    if (!coordinates) {
      console.log(`${getDate()} ${getTime()} | Coordinates not recognized.`);
      return false;
    }

    let splitCoordinates = input[1].split(",");
    edits.push({
      range: `${ssN}!B${row}`,
      values: [[splitCoordinates[0]]]
    });
    edits.push({
      range: `${ssN}!C${row}`,
      values: [[splitCoordinates[1]]]
    });
  }
  else if (column === "category") {
    edits.push({
      range: `${ssN}!D${row}`,
      values: [[input[1]]]
    });
  }
  else if (column === "description") {
    edits.push({
      range: `${ssN}!E${row}`,
      values: [[input[1]]]
    });
  }

  let action = await gottenSheets.spreadsheets.values.batchUpdate({
    spreadsheetId: ssID,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data: edits
    }
  });

  if (action) {
    console.log(`${getDate()} ${getTime()} | Column:${column} Name:${input[0]} Owner:${owner} has been updated to ${input[1]}.`);
    return true;
  }
  else {
    console.log(`${getDate()} ${getTime()} | Column:${column} Name:${input[0]} Owner:${owner} could not be updated.`);
    return false;
  }
}

async function deleteRows(input, owner, column) {
  let row = await getRow(input[0], owner, column);
  if (!row) {
    console.log(`${getDate()} ${getTime()} | Row Name:${input[0]} Owner:${owner} could not be found.`);
    return false;
  }

  let action = await gottenSheets.spreadsheets.batchUpdate({
    spreadsheetId: ssID,
    resource: {
      requests: [{
        deleteDimension: {
          range: {
            sheetId: gID,
            dimension: "ROWS",
            startIndex: row -1,
            endIndex: row
          }
        }
      }]
    }
  });

  if (action) {
    console.log(`${getDate()} ${getTime()} | Name:${input[0]} Owner:${owner} has been deleted.`);
    return true;
  }
  else {
    console.log(`${getDate()} ${getTime()} | Name:${input[0]} Owner:${owner} could not be deleted.`);
    return false;
  }
}
