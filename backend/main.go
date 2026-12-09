package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"tapis-backend/internal/api"
	"tapis-backend/internal/cache"
	"tapis-backend/internal/config"
	"tapis-backend/internal/worker"
)

func main() {
	cfg := config.Load()

	hybridCache := cache.NewHybridCache(cfg.RedisURL, cfg.CacheTTLSeconds)
	mlWorker := worker.NewMLWorker(cfg.AIEngineDir, cfg.PythonBin, cfg.ModelsDir, cfg.ModelIdleTTLSeconds)
	defer mlWorker.Close()
	mlWorker.WarmupAsync()

	srv := api.NewServer(cfg, hybridCache, mlWorker)

	httpServer := &http.Server{
		Addr:              cfg.Host + ":" + cfg.Port,
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 15 * time.Second,
	}

	go func() {
		log.Printf("[%s] listening on http://%s:%s (AI dir: %s)", cfg.AppName, cfg.Host, cfg.Port, cfg.AIEngineDir)
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	log.Println("Shutting down server gracefully...")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = httpServer.Shutdown(ctx)
}
