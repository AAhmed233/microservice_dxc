package com.dxc.banking.cards;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CardApplicationRepository extends JpaRepository<CardApplication, Long> {
    List<CardApplication> findAllByOrderByIdDesc();
    List<CardApplication> findAllByOwnerUsernameOrderByIdDesc(String ownerUsername);
}
