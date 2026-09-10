---
title: Bare-Metal STM32F4 Thermostat Controller
summary: |-
  A bare-metal thermostat controller built in C for the STM32F4 microcontroller family.

  The project combines a BME280 environmental sensor, SSD1306 OLED display, potentiometer, push button, and LED output to implement a simple embedded thermostat controller without an RTOS or high-level hardware abstraction framework.

  The firmware directly configures and controls STM32 peripherals at the register level, making the project a practical example of low-level embedded development.
category: Embedded Systems
context: personal
organization: ''
role: ''
started: 2026-08-01
ended: 2026-08-31
ongoing: true
tech:
  - I²C1
  - SPI2
  - USART2
  - ADC1
  - GPIO
  - EXTI
  - TIM2
  - SysTick
standards: []
cover: /uploads/thermostat.png
repo: https://github.com/Yamin1999/Bare-Metal-Thermostat
demo: ''
docs: ''
video: ''
confidentiality: ''
featured: true
order: 1
published: true
publishedAt: 2026-09-01
---

## Overview

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#overview)

The thermostat operates in two modes:

### RUNNING Mode

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#running-mode)

The controller continuously:

- Reads temperature, humidity, and pressure from the BME280.
- Displays the measurements on the SSD1306 OLED.
- Compares the measured temperature against the configured target.
- Activates the heating output when the temperature is below the target.
- Reports system status and measurements through UART.

### CONFIG Mode

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#config-mode)

The user can press the push button to enter configuration mode.

In CONFIG mode:

- The potentiometer controls the target temperature.
- The selected setpoint is displayed on the OLED.
- The LED provides visual feedback through timer-driven blinking.
- Pressing the button again returns the system to RUNNING mode.

The target temperature can be adjusted between **15°C and 36°C**.

***

## Hardware

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#hardware)

The project was developed around the **NUCLEO-F446RE** development board.

### Components

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#components)

- STM32F446RE / NUCLEO-F446RE
- BME280 temperature, humidity and pressure sensor
- SSD1306 128×64 monochrome OLED
- Potentiometer
- Push button
- On-board LED
- USB connection through the Nucleo ST-LINK interface

***

## Communication Interfaces

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#communication-interfaces)

The project demonstrates several common embedded communication and peripheral interfaces.

| Peripheral | Purpose |
| --- | --- |
| **I²C1** | BME280 communication |
| **SPI2** | SSD1306 OLED communication |
| **USART2** | Serial logging and debugging |
| **ADC1** | Potentiometer input |
| **GPIO** | LED and control signals |
| **EXTI** | Push-button interrupt |
| **TIM2** | Periodic LED blinking |
| **SysTick** | Millisecond timing and delays |

### BME280 — I²C

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#bme280--ic)

The BME280 communicates with the MCU using **I²C**.

The driver handles sensor initialization, calibration data, and measurement acquisition.

The application uses the sensor to obtain:

- Temperature
- Relative humidity
- Atmospheric pressure

### SSD1306 — SPI

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#ssd1306--spi)

The OLED uses **SPI** for display communication.

The firmware maintains a **128×64 framebuffer** and sends the framebuffer to the SSD1306 controller when the display is updated.

The display driver also provides basic drawing primitives such as:

- Pixels
- Characters
- Strings
- Horizontal/vertical lines
- Rectangles
- Filled rectangles

### UART

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#uart)

USART2 is used for debugging and runtime monitoring at:

```plain
115200 baud

```

Example output:

```plain
=== Thermostat started ===

Temperature: 31.48 C
Pressure: 1002.72 hPa
Humidity: 63.19 %RH

```

### Driver Layer

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#driver-layer)

The driver layer handles direct interaction with STM32 peripherals and external devices.

For example:

```plain
BME280 driver
     ↓
I²C driver
     ↓
STM32 I²C1 registers

```

and:

```plain
SSD1306 driver
     ↓
SPI driver
     ↓
STM32 SPI2 registers

```

The application layer does not need to deal with individual peripheral registers for every sensor/display operation.

***

## Application Flow

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#application-flow)

The main application follows a simple state-machine approach:

```plain
                 ┌───────────────┐
                 │    STARTUP   │
                 └───────┬───────┘
                         │
                         ▼
                Initialize peripherals
                         │
                         ▼
                 ┌───────────────┐
          ┌──────│    RUNNING    │──────┐
          │      └───────────────┘      │
          │              │            │
          │              │ Button      │
          │              ▼            │
          │      ┌───────────────┐      │
          └──────│     CONFIG    │──────┘
                 └───────────────┘
                         │
                         ▼
                 Update setpoint
                 using potentiometer

```

***

## Thermostat Logic

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#thermostat-logic)

The heating decision is intentionally simple:

```plain
if measured_temperature < target_temperature
        heating = ON
else
        heating = OFF

```

The heating state is represented by the MCU's GPIO-controlled LED in this implementation.

This keeps the project focused on the embedded control architecture while leaving the actual power-stage/heater implementation as a future hardware extension.

***

## Configuration

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#configuration)

The default target temperature is:

```plain
25°C

```

In CONFIG mode, the potentiometer is converted through the ADC and mapped to:

```plain
15°C → 36°C

```

The setpoint is retained when returning to RUNNING mode.

***

## Timing and Interrupts

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#timing-and-interrupts)

The project uses **SysTick** for millisecond timing and delays.

**TIM2** is used for periodic LED blinking while the system is in CONFIG mode.

The user button is handled using:

```plain
PC13 → EXTI13

```

A software debounce period prevents multiple state transitions caused by a single button press.

This gives the project practical experience with both **polling-based application logic** and **interrupt-driven events**.

***

## Bare-Metal Approach

[](https://github.com/Yamin1999/Bare-Metal-Thermostat/tree/master#bare-metal-approach)

No RTOS is used.

The firmware directly configures STM32 peripheral registers for:

- GPIO
- I²C
- SPI
- USART
- ADC
- TIM2
- EXTI
- SysTick

For example, peripheral clocks, GPIO modes, alternate functions, SPI configuration, and interrupt configuration are explicitly controlled by the firmware.

This makes the project useful for understanding what happens underneath higher-level embedded frameworks.
