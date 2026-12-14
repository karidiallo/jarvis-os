FROM jarvis-hermes-base:rc22
USER root
RUN mkdir -p /run/mission && chown 1000:1000 /run/mission
WORKDIR /opt/hermes
COPY worker.py /opt/hermes/jarvis_mission.py
USER 1000:1000
ENTRYPOINT ["/opt/hermes/.venv/bin/python","/opt/hermes/jarvis_mission.py"]
CMD []
