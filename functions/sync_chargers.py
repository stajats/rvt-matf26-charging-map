import json
import os
import urllib.parse
import urllib.request
from decimal import Decimal

from functions.db import table
from functions.towns import town_from_address
from functions.responses import json_response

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

def to_item(charger):
    addressinfo = charger.get("AddressInfo") or {}
    town_raw = addressinfo.get("Town") or ""
    town_normalized = town_from_address(addressinfo)

    if not town_normalized:
        return None

    item = {
        "id": str(charger["ID"]),
        "town_normalized": town_normalized,
        "town": town_raw.strip() or town_normalized,
        "title": addressinfo.get("Title") or "N/A",
        "addressLine1": addressinfo.get("AddressLine1") or "N/A",
        "postcode": addressinfo.get("Postcode") or "N/A",
        "latitude": Decimal(str(addressinfo["Latitude"])),
        "longitude": Decimal(str(addressinfo["Longitude"])),
        "numberOfPoints": charger.get("NumberOfPoints") or 0,
        "isRecentlyVerified": charger.get("IsRecentlyVerified", False),
        "dateLastVerified": charger.get("DateLastVerified"),
        "dateLastStatusUpdate": charger.get("DateLastStatusUpdate"),
        "usageCost": charger.get("UsageCost"),
        "usageTypeID": charger.get("UsageTypeID"),
        "statusTypeID": charger.get("StatusTypeID"),
        "operatorID": charger.get("OperatorID"),
    }

    connections = charger.get("Connections") or []

    if connections:
        item["connections"] = [
            {
                "connectionTypeID": connection.get("ConnectionTypeID"),
                "statusTypeID": connection.get("StatusTypeID"),
                "levelID": connection.get("LevelID"),
                "powerKW": Decimal(str(connection["PowerKW"]))
                    if connection.get("PowerKW") is not None else None,
                "currentTypeID": connection.get("CurrentTypeID"),
                "voltage": connection.get("Voltage"),
                "amps": connection.get("Amps"),
                "quantity": connection.get("Quantity"),
            }
            for connection in connections
        ]

    return item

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

    return json_response(200, {
        "count": len(items),
        "deleted": deleted
    })