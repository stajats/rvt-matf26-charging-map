import json
import os
import urllib.parse
import urllib.request
from decimal import Decimal

from functions.db import table
from functions.towns import town_from_address

OCM_URL = "https://api.openchargemap.io/v3/poi"

def fetch_chargers():
    params = {
        "key": os.environ["OCM_API_KEY"],
        "countrycode": "RS",
        "compact": "true",
        "verbose": "false",
    }

    url = f"{OCM_URL}?{urllib.parse.urlencode(params)}"

    request = urllib.request.Request(
        url,
        headers={"User-Agent": "ev-chargers-matf/1.0"}
    )

    with urllib.request.urlopen(request) as response:
        return json.load(response)


import unicodedata


CYRILLIC_TO_LATIN = str.maketrans({
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d",
    "ђ": "dj", "е": "e", "ж": "z", "з": "z", "и": "i",
    "ј": "j", "к": "k", "л": "l", "љ": "lj", "м": "m",
    "н": "n", "њ": "nj", "о": "o", "п": "p", "р": "r",
    "с": "s", "т": "t", "ћ": "c", "у": "u", "ф": "f",
    "х": "h", "ц": "c", "ч": "c", "џ": "dz", "ш": "s"
})


def town_from_address(town):
    if not town:
        return ""

    town = town.strip().casefold()
    town = town.translate(CYRILLIC_TO_LATIN)

    town = town.replace("đ", "dj")
    town = town.replace("č", "c")
    town = town.replace("ć", "c")
    town = town.replace("š", "s")
    town = town.replace("ž", "z")

    town = unicodedata.normalize("NFKD", town)
    town = "".join(c for c in town if c.isalnum())

    return town

def to_item(charger):

    addressinfo = charger.get("AddressInfo") or {}
    town_raw = addressinfo.get("Town") or ""
    town_normalized = town_from_address(town_raw)

    if not town_normalized:
        return None

    return {
        "id": str(charger["ID"]),
        "town_normalized": town_normalized,
        "town": town_raw.strip(),
        "title": addressinfo.get("Title") or "N/A",
        "addressLine1": addressinfo.get("AddressLine1") or "N/A",
        "postcode": addressinfo.get("Postcode") or "N/A",
        "latitude": Decimal(str(addressinfo["Latitude"])),
        "longitude": Decimal(str(addressinfo["Longitude"])),
        "numberOfPoints": charger.get("NumberOfPoints") or 0,
        "isRecentlyVerified": charger.get("IsRecentlyVerified", False)
    }
    

def remove_outdated_chargers(current_ids):
    existing_ids = set()
    response = table.scan(ProjectionExpression="id")

    while True:
        existing_ids.update(
            item["id"] for item in response.get("Items", [])
        )

        if "LastEvaluatedKey" not in response:
            break

        response = table.scan(
            ProjectionExpression="id",
            ExclusiveStartKey=response["LastEvaluatedKey"]
        )

    outdated_ids = existing_ids - current_ids

    with table.batch_writer() as batch:
        for charger_id in outdated_ids:
            batch.delete_item(Key={"id": charger_id})

    return len(outdated_ids)

def handler(event, context):
    chargers = fetch_chargers()
    items = [item for charger in chargers if (item := to_item(charger)) is not None]

    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=item)

    current_ids = {str(charger["ID"]) for charger in chargers}
    deleted = remove_outdated_chargers(current_ids)

    return {
        "statusCode": 200,
        "body": json.dumps({
            "count": len(items),
            "deleted": deleted
        })
    }