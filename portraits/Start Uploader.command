#!/bin/bash
cd "$(dirname "$0")" && npm install --omit=dev --silent && npm run uploader
