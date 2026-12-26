from boto3.dynamodb.conditions import Key

from functions.db import table
from functions.responses import json_response
from functions.towns import normalize_town


def handler(event, context):
    params = event.get("queryStringParameters") or {}
    town = normalize_town(params.get("town"))

    if town:
        response = table.query(
            IndexName="town-index",
            KeyConditionExpression=Key("town_normalized").eq(town)
        )
    else:
        response = table.scan()

    chargers = response.get("Items", [])

    while "LastEvaluatedKey" in response:
        if town:
            response = table.query(
                IndexName="town-index",
                KeyConditionExpression=Key("town_normalized").eq(town),
                ExclusiveStartKey=response["LastEvaluatedKey"]
            )
        else:
            response = table.scan(
                ExclusiveStartKey=response["LastEvaluatedKey"]
            )

        chargers.extend(response.get("Items", []))

    return json_response(200, {
        "town": town or "Srbija",
        "count": len(chargers),
        "chargers": chargers
    })
