import requests
import time

TOKEN = "qwx8xacnd7d89d9o"
PHONE = "56976487772"

last_tweet = ""

while True:

    url = "https://api.fxtwitter.com/Central_CBT"

    r = requests.get(url).json()

    tweet = r["tweets"][0]["text"]

    if tweet != last_tweet:

        if "B-5" in tweet or "RX-5" in tweet or "MX-5" in tweet:

            direccion = tweet.replace("\n"," ")

            maps = "https://www.google.com/maps/search/?api=1&query=" + direccion.replace(" ","+")

            mensaje = f"*Central CBT*\n\n{direccion}\n\n{maps}"

            requests.get(
                f"https://api.callmebot.com/whatsapp.php?phone={PHONE}&text={mensaje}&apikey={TOKEN}"
            )

        last_tweet = tweet

    time.sleep(10)
