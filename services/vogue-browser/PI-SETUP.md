# Run the browser on a Raspberry Pi

The Pi 4 can be tried as a low-cost host. It needs a modern 64-bit OS, Docker
with Compose, OpenSSL, internet access, and enough RAM for Chromium. The
service processes one collection at a time. Actual performance depends on
your Pi's RAM and cooling.

## Before starting

Check the Pi in a terminal over SSH or with a keyboard

    uname -m
    cat /etc/os-release
    free -h

Continue if the architecture is aarch64. If the Pi still uses an old Buster
installation or a 32-bit OS, back up your files and prepare a separate SD card
with a current 64-bit Raspberry Pi OS. Reimaging erases the selected card.
Do not overwrite your existing card without a backup.

Install Docker and its Compose plugin for your OS using the official Docker
instructions. Make sure `docker info` and `docker compose version` work as
your user. Install OpenSSL if it is missing.

## Start the service

Clone or update the project on the Pi, then from the repository root run

    cd services/vogue-browser
    bash setup-pi.sh

The script builds the matching Playwright image on the Pi, starts the service
on localhost only, generates a private password if one does not exist, and
checks whether Chromium launches. It does not install system packages or
change the OS. The first image download can be large.

The password is stored in `~/.config/the-eye/vogue-browser.env` with
restricted permissions. Keep it private. You can read it on your own Pi when
entering the matching Lovable secret. Never commit or paste it into a chat.

## Connect The Eye

Create a Cloudflare Tunnel in your Cloudflare account and install its
`cloudflared` connector on the Pi using the dashboard's Linux ARM64 instructions.
For a stable public hostname, connect a domain you control to Cloudflare.
Add a published application route for a hostname such as
`browser.your-domain.example` pointing to `http://127.0.0.1:8080`.
Keep the tunnel and Pi running. The service still requires its bearer password.

In The Eye's server-side secrets set

- VOGUE_GALLERY_SERVICE_URL to your published HTTPS address
- VOGUE_GALLERY_SERVICE_TOKEN to the value after the equals sign in the private
  password file on the Pi

Restart or redeploy The Eye if its host requires it for secrets to take effect.
Then retrieve a Vogue collection. The browser may need selector adjustments
if the live gallery differs from the fixture.

## Maintenance

From this directory, with the same user

    export VOGUE_ENV_FILE="$HOME/.config/the-eye/vogue-browser.env"
    docker compose -f compose.pi.yml logs --tail=50
    docker compose -f compose.pi.yml down

To start again, run `bash setup-pi.sh`. The service restarts with Docker after
a reboot. The tunnel must also be running. Avoid opening router ports directly.
