const socket = io();

const statusCard = document.getElementById("statusCard");
const rampText = document.getElementById("rampText");
const distanceText = document.getElementById("distanceText");

function action(url) {
  fetch(url);
}

socket.on("state-update", (state) => {
  const statusMap = {
    0: "slobodno",
    1: "rezervirano",
    2: "zauzeto",
  };

  statusCard.innerText = statusMap[state.status];

  statusCard.className = "status-card";

  if (state.status === 0) {
    statusCard.classList.add("green");
  }

  if (state.status === 1) {
    statusCard.classList.add("orange");
  }

  if (state.status === 2) {
    statusCard.classList.add("red");
  }

  rampText.innerText = state.ramp ? "dignuta" : "spuštena";

  distanceText.innerText = state.distance;
});

const spotSelect = document.getElementById("spotSelect");

for (let i = 1; i <= 18; i++) {
  const option = document.createElement("option");

  option.value = String(i).padStart(3, "0");

  option.textContent = String(i).padStart(3, "0");

  spotSelect.appendChild(option);
}

function changeSpot() {
  const location = document.getElementById("locationSelect").value;

  const spot = document.getElementById("spotSelect").value;

  fetch(`/change-config?location=${location}&spot=${spot}`)
    .then((res) => {
      res.json().then((data) => console.log(data));

      const msg = document.getElementById("successMessage");

      msg.style.display = "flex";

      msg.innerText = `Spojen na ${location} - mjesto ${spot}`;
    })
    .catch((err) => {
      console.error(err);
      alert("Greška kod spajanja");
    });
}
