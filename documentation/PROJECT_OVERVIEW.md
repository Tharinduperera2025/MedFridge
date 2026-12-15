# Project Overview

## About the project

MedFridge is an IoT-based medicine refrigerator monitoring project. The aim is to help users monitor refrigerator conditions and notice events that need attention.

The project is being developed as a student project. Hardware, firmware, database structure, and the web interface are still being worked on.

## Main goals

- Monitor temperature and humidity inside a refrigerator.
- Detect when the refrigerator door opens or closes.
- Monitor the refrigerator power status.
- Send readings and events to a remote system.
- Show useful information through a web interface.
- Keep a history of readings and events for later review.

These are project goals. The availability of each feature depends on the current hardware and software implementation.

## Current project structure

| Folder or file | Purpose |
| --- | --- |
| `frontend/` | Web interface files, including HTML, CSS, JavaScript, and assets. |
| `firmware/` | ESP32 firmware experiments and device code. |
| `hardware/` | Hardware component information and circuit diagrams. |
| `firebase/` | Firebase notes and database-related files. |
| `documentation/` | Project guides and technical documentation. |
| `package.json` | Frontend project scripts and dependencies. |
| `firebase.json` | Firebase Hosting and Realtime Database configuration. |

## Hardware direction

The current component notes list ESP32-C3 SuperMini boards, an SHT31 temperature and humidity sensor, a reed switch and magnet for door detection, and supporting power components. The exact design and connections should be checked against the latest hardware files before building the device.

## Software direction

The repository includes a Vite-based frontend and the Firebase JavaScript package. Firebase Realtime Database is used in the project configuration and database documentation. The final data flow and deployed features are still under development.

## Basic system idea

1. Sensors collect refrigerator readings or detect a door or power event.
2. The microcontroller processes the sensor information.
3. The device sends supported data to the connected system.
4. Firebase stores the data when the relevant connection and database rules are configured.
5. The web interface reads and displays the available information.

This describes the intended system flow. It does not mean every step is complete in the current version.

## Project status

The repository contains early firmware, frontend, hardware, and Firebase work. Some files are tests or experiments. Check the related source files before assuming a feature is ready for normal use.
