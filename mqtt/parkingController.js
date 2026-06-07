const mqtt = require("mqtt");
require("dotenv").config();

class ParkingController {
  constructor(onUpdate, config) {
    this.onUpdate = onUpdate;

    this.location = config.location;
    this.spotId = config.spotId;

    this.IN_TOPIC = `intstv26_parking/in/${this.location}`;

    this.OUT_TOPIC = `intstv26_parking/out/${this.location}/spot/${this.spotId}`;

    this.MQTT_URI = process.env.MQTT_URI;
    this.USERNAME = process.env.MQTT_USERNAME;
    this.PASSWORD = process.env.MQTT_PASSWORD;

    // 0 = slobodno
    // 1 = rezervirano
    // 2 = zauzeto

    this.currentStatus = 0;

    this.distance = 100;

    this.rampUpState = false;

    this.reservationTimer = null;

    this.client = mqtt.connect(this.MQTT_URI, {
      username: this.USERNAME,
      password: this.PASSWORD,
      reconnectPeriod: 5000,
    });

    this.setupMQTT();
  }

  setupMQTT() {
    this.client.on("connect", () => {
      console.log("MQTT CONNECTED");

      this.client.subscribe(this.OUT_TOPIC);

      console.log("SUBSCRIBED:", this.OUT_TOPIC);

      this.publishStatus();
      this.publishDistance();
      this.publishRamp();

      this.emitState();
    });

    this.client.on("message", (_, message) => {
      try {
        const parsed = JSON.parse(message.toString());

        const node = parsed.contentNodes?.[0];

        if (!node) {
          return;
        }

        const resource = node.source?.resource;
        if (resource !== this.getResourceName("status")) {
          return;
        }
        const value = node.value;

        console.log(
          "MQTT IN:",
          resource,
          "=",
          value,
          "(local status:",
          this.currentStatus,
          ")",
        );

        if (value === this.currentStatus) {
          return;
        }

        if (value === 1 && this.currentStatus === 0) {
          console.log("REMOTE RESERVATION");

          this.reserveSpot(20, false);

          return;
        }

        if (value === 0 && this.currentStatus === 1) {
          console.log("REMOTE FREE");

          this.forceFree();

          return;
        }

        if (value === 2 && this.currentStatus !== 2) {
          console.log("REMOTE OCCUPIED");

          this.currentStatus = 2;

          this.emitState();

          return;
        }
      } catch (err) {
        console.error(err);
      }
    });
  }

  emitState() {
    this.onUpdate({
      status: this.currentStatus,
      distance: this.distance,
      ramp: this.rampUpState,
    });
  }

  statusToString(status) {
    switch (status) {
      case 0:
        return "slobodno";

      case 1:
        return "rezervirano";

      case 2:
        return "zauzeto";
    }
  }

  getResourceName(type) {
    return `${this.location}_spot_${this.spotId}_${type}`;
  }

  buildPayload(resource, value) {
    return JSON.stringify({
      contentNodes: [
        {
          source: {
            resource: resource,
          },

          value: value,

          time: new Date().toISOString(),
        },
      ],
    });
  }

  publishResource(resource, value) {
    const payload = this.buildPayload(resource, value);

    this.client.publish(this.IN_TOPIC, payload);

    console.log("PUBLISH:", resource, value);
  }

  publishDistance() {
    this.publishResource(this.getResourceName("distance"), this.distance);
  }

  publishRamp() {
    this.publishResource(
      this.getResourceName("ramp"),
      this.rampUpState ? 1 : 0,
    );
  }

  publishStatus() {
    this.publishResource(this.getResourceName("status"), this.currentStatus);
  }

  setState(newState) {
    if (newState === this.currentStatus) {
      return;
    }

    this.currentStatus = newState;

    console.log("STATE ->", this.statusToString(this.currentStatus));

    this.publishStatus();

    this.emitState();
  }

  upRamp(publish = true) {
    this.rampUpState = true;

    console.log("RAMP UP");

    if (publish) {
      this.publishRamp();
    }

    this.emitState();
  }

  downRamp(publish = true) {
    this.rampUpState = false;

    console.log("RAMP DOWN");

    if (publish) {
      this.publishRamp();
    }

    this.emitState();
  }

  reserveSpot(duration = 20, publishStatus = true) {
    if (this.currentStatus !== 0) {
      return;
    }

    console.log("RESERVED");

    if (publishStatus) {
      this.setState(1);
    } else {
      this.currentStatus = 1;
      this.emitState();
    }

    this.upRamp(publishStatus);

    if (this.reservationTimer) {
      clearTimeout(this.reservationTimer);
    }

    this.reservationTimer = setTimeout(() => {
      if (this.currentStatus === 1) {
        console.log("RESERVATION TIMEOUT");

        this.downRamp();

        this.setState(0);
      }
    }, duration * 1000);
  }

  vehicleArrived() {
    console.log("VEHICLE ARRIVED");

    this.distance = 10;

    this.publishDistance();

    if (this.rampUpState) {
      this.downRamp();
    }

    this.setState(2);

    this.emitState();
  }

  vehicleLeft() {
    console.log("VEHICLE LEFT");

    this.distance = 100;

    this.publishDistance();

    this.setState(0);

    this.emitState();
  }

  forceFree() {
    console.log("FORCE FREE");

    this.distance = 100;

    if (this.reservationTimer) {
      clearTimeout(this.reservationTimer);
    }

    this.downRamp();

    this.publishDistance();

    this.setState(0);

    this.emitState();
  }

  disconnect() {
    if (this.reservationTimer) {
      clearTimeout(this.reservationTimer);
    }

    if (this.client) {
      this.client.removeAllListeners();
      this.client.end(true);
    }
  }
}

module.exports = ParkingController;
