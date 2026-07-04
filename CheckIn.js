const jsonFile = "./CheckedIn.json";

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

async function parseJsonData() {
  let jsonData = [];
  if (fs.existsSync(jsonFile)) {
    jsonData = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
    return jsonData;
  }
  else {
    console.log(`${getDate()} ${getTime()} | jsonFile ${jsonFile} does not exist or does not have the right permissions!`);
    return false;
  }
}

export async function getDaysCheckedIn() {
  let jsonData = await parseJsonData();
  let checkedOut = [];
  for (let i = 0; i < jsonData.length; i++) {
    if (jsonData[i].days >= 7) {
      checkedOut.push(jsonData[i].username);
      checkOut(jsonData[i].username);
      jsonData.splice(i, 1);
    }
  }
  for (let i = 0; i < jsonData.length; i++) {
    if (jsonData[i].days < 7) {
      jsonData[i].days++;
      fs.writeFileSync(jsonFile, JSON.stringify(jsonData, null, 2), "utf8");
    }
  }
  if (checkedOut.length > 0) {
    return checkedOut;
  }
  else {
    return false;
  }
}

export async function checkIn(location, country, username){
  await checkOut(username);

  let jsonData = await parseJsonData();

  let newData = {
    username: username,
    location: location,
    country: country,
    days: 0
  };

  jsonData.push(newData);

  fs.writeFileSync(jsonFile, JSON.stringify(jsonData, null, 2), "utf8");
  console.log(`${getDate()} ${getTime()} | ${username} has been checked in to ${location}, ${country}.`);
  return jsonData;
}

export async function checkOut(username){
  let jsonData = await parseJsonData();
  let copyData = await [...jsonData];
  for (let i = 0; i < jsonData.length; i++) {
    if (jsonData[i].username === username) {
      jsonData.splice(i, 1);
      fs.writeFileSync(jsonFile, JSON.stringify(jsonData, null, 2), "utf8");
      console.log(`${getDate()} ${getTime()} | ${username} has been checked out from ${copyData[i].location}, ${copyData[i].country}.`);
      return copyData[i];
    }
  }
  console.log(`${getDate()} ${getTime()} | Tried to check out ${username}: user was not checked in.`);
}

export async function whoIsIn(locationOrCountry, username){
  let jsonData = await parseJsonData();
  let returnData = [];
  for (let i = 0; i < jsonData.length; i++) {
    if (jsonData[i].location === locationOrCountry && jsonData[i].username !== username) {
      returnData.push(jsonData[i].username);
    }
    else if (jsonData[i].country === locationOrCountry && jsonData[i].username !== username) {
      returnData.push(jsonData[i].username);
    }
  }
  if (returnData.length > 0) {
    return returnData;
  }
  else {
    return false;
  }
}

export async function whereIs(username){
  let jsonData = await parseJsonData();
  for (let i = 0; i < jsonData.length; i++) {
    if (jsonData[i].username === username) {
      return jsonData[i];
    }
  }
  return false;
}
